{
  description = "ARTIQ environment for unkernel";

  inputs.extrapkg.url =
    "git+https://git.m-labs.hk/M-Labs/artiq-extrapkg.git?ref=release-9";

  outputs = { self, extrapkg }:
    let
      system = "aarch64-linux";
      upstream = extrapkg.inputs.artiqpkgs;
      recipes = upstream.packages.x86_64-linux;

      # Use the same nixpkgs revision as ARTIQ, with ARM packages.
      pkgs = import upstream.inputs.nixpkgs { inherit system; };
      python = pkgs.python3Packages;

      sipyco = python.buildPythonPackage {
        inherit (upstream.inputs.sipyco.packages.x86_64-linux.sipyco)
          pname version src;

        pyproject = true;
        build-system = [ python.setuptools ];
        propagatedBuildInputs = [
          python.pybase64
          python.numpy
        ];

        nativeCheckInputs = [ pkgs.openssl ];
        checkPhase = "python -m unittest discover sipyco.test -v";
        pythonImportsCheck = [ "sipyco" ];
      };

      comtools =
        upstream.inputs.artiq-comtools.packages.${system}.artiq-comtools.overridePythonAttrs {
          propagatedBuildInputs = [
            python.numpy
            python.aiohttp
            sipyco
          ];
        };

      pythonparser = python.buildPythonPackage {
        inherit (recipes.pythonparser) pname version src;
        pyproject = true;
        build-system = [ python.setuptools ];
        propagatedBuildInputs = [ python.regex ];
        doCheck = false;
        pythonImportsCheck = [ "pythonparser" ];
      };

      artiq = python.buildPythonPackage {
        inherit (recipes.artiq) pname version src preBuild;
        pyproject = true;
        build-system = [ python.setuptools ];

        # Desktop frontends are outside this environment's scope.
        pythonRemoveDeps = [ "qasync" "pyqtgraph" ];

        propagatedBuildInputs = [
          sipyco
          comtools
          pythonparser
          pkgs.llvm_20
          pkgs.lld_20
        ] ++ (with python; [
          numpy
          scipy
          python-dateutil
          prettytable
          h5py
          lmdb
          pygit2
          llvmlite
          levenshtein
          platformdirs
          pyserial
          tqdm
          jsonschema
        ]);

        # Experiment workers must inherit the combined Python environment.
        makeWrapperArgs = [
          ''--run 'if [ -n "$NIX_PYTHONPREFIX" ]; then export PATH="$NIX_PYTHONPREFIX/bin:$PATH"; fi' ''
        ];

        # Upstream's full suite also requires its compiler test support library.
        doCheck = false;
        pythonImportsCheck = [
          "artiq.frontend.artiq_master"
          "artiq.master.worker_impl"
          "artiq.experiment"
        ];
      };
    in {
      packages.${system} = {
        inherit artiq;

        default = pkgs.buildEnv {
          name = "artiq-env";
          paths = [
            (pkgs.python3.withPackages (_: [ artiq ]))
          ];
        };
      };
    };

  nixConfig = {
    extra-trusted-public-keys =
      "nixbld.m-labs.hk-1:5aSRVA5b320xbNvu30tqxVPXpld73bhtOeH6uAjRyHc=";
    extra-substituters = "https://nixbld.m-labs.hk";
  };
}
