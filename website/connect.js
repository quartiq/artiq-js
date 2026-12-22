const input = document.querySelector("#master");
const command = document.querySelector("#proxy-command");
const link = document.querySelector("#connect");

const launcher = new URL("./proxy.sh", location.href);
const quote = (value) => "'" + value.replaceAll("'", "'\\''") + "'";

const update = () => {
  const master = input.value.trim() || "localhost";

  command.textContent =
    `curl -fsSL ${quote(launcher.href)} | bash -s -- --master ${quote(master)}`;

  const url = new URL("./web/", location.href);
  url.searchParams.set("master", master);
  url.searchParams.set("proxy", "ws://localhost:1071");
  link.href = url.href;
};

input.addEventListener("input", update);
update();
