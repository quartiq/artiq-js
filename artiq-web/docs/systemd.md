# Run as a systemd service

Install ARTIQ web at `~/.local/bin/artiq-web` and complete the
[ARTIQ setup](artiq.md).

On the computer serving the interface, create:

```sh
mkdir -p ~/.config/systemd/user
```

Save this as `~/.config/systemd/user/artiq-web.service`:

```ini
[Unit]
Description=ARTIQ web interface

[Service]
ExecStart=%h/.local/bin/artiq-web --bind 0.0.0.0 --proxy ws://lab-server:1071
Restart=on-failure
RestartSec=5
KillSignal=SIGINT

[Install]
WantedBy=default.target
```

Replace `lab-server` with your proxy’s hostname, reachable from the browser.

Stop any manually started web server, then enable the service:

```sh
systemctl --user daemon-reload
systemctl --user enable --now artiq-web
loginctl enable-linger "$USER"
```

It now starts at boot and continues after logout. Keep your master and
controller manager running through your existing setup.

To update:

```sh
systemctl --user stop artiq-web
~/.local/bin/artiq-web -U
systemctl --user start artiq-web
```
