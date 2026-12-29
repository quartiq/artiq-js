# ARTIQ web

A browser interface for ARTIQ. Requires Python 3.9 or newer.

## Install

Download [artiq-web](https://github.com/quartiq/artiq-js/releases/latest/download/artiq-web)
and make it executable:

```sh
chmod +x artiq-web
```

Optionally move it into a directory on your PATH:

```sh
mkdir -p ~/.local/bin
mv artiq-web ~/.local/bin/
```

## Run

Complete the [ARTIQ setup](docs/artiq.md) once before connecting.
If you kept the executable in the current directory, use `./artiq-web`.

```sh
artiq-web
```

Open the printed URL. Stop with Ctrl+C.

To serve other computers on your lab network:

```sh
artiq-web --bind 0.0.0.0 --proxy ws://lab-server:1071
```

Replace `lab-server` with your proxy’s hostname, reachable from your browser.
Open the web server’s address on port 8080.

The master defaults to `localhost`, as reached by the proxy.

To start automatically, see [Run as a systemd service](docs/systemd.md).

## Update

```sh
artiq-web -U
```

Restart after updating.
