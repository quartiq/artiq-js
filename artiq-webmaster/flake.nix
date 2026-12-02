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
        pythonRemoveDeps = [ "qasync" "pyqtgraph" "llvmlite" "scipy" ];

        propagatedBuildInputs = [
          sipyco
          comtools
          pythonparser
        ] ++ (with python; [
          numpy
          python-dateutil
          prettytable
          h5py
          lmdb
          pygit2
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

        patches = [ ./patches/lazy-compiler-imports.patch ];
      };

      environment = pkgs.buildEnv {
        name = "artiq-env";
        paths = [
          (pkgs.python3.withPackages (_: [ artiq ]))
        ];
      };

      # Package the ARM environment using native host tools.
      hostPkgs = import upstream.inputs.nixpkgs {
        system = "x86_64-linux";
      };

      closure = hostPkgs.closureInfo {
        rootPaths = [ environment ];
      };

      bundle = hostPkgs.runCommand "artiq-runtime.tar.gz" {
        nativeBuildInputs = [ hostPkgs.gnutar hostPkgs.gzip ];
      } ''
        # Record the entry point alongside the store paths.
        printf '%s\n' '${environment}' > environment

        tar --create \
          --use-compress-program='gzip -n' \
          --file="$out" \
          --owner=0 --group=0 --numeric-owner \
          --verbatim-files-from \
          --exclude='*/lib/python*/config-*/libpython*.a' \
          --exclude='*/site-packages/numpy/*/tests' \
          --exclude='*/site-packages/numpy/tests' \
          --exclude='*/site-packages/scipy/*/tests' \
          --exclude='*/site-packages/scipy/tests' \
          --files-from=${closure}/store-paths \
          environment
      '';

    in {
      packages.${system} = {
        inherit artiq;
        default = environment;
      };

      packages.x86_64-linux.bundle = bundle;
    };

  nixConfig = {
    extra-trusted-public-keys =
      "nixbld.m-labs.hk-1:5aSRVA5b320xbNvu30tqxVPXpld73bhtOeH6uAjRyHc=";
    extra-substituters = "https://nixbld.m-labs.hk";
  };
}
