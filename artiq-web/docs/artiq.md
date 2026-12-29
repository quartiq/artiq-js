# ARTIQ setup

We assume the controller manager and WebSocket proxy run alongside your
ARTIQ master. Run these steps there, in your ARTIQ environment.

## Configure the proxy

Save the [example allowed-targets file](https://git.m-labs.hk/M-Labs/artiq-comtools/src/branch/master/examples/wsproxy_targets.cfg)
as `wsproxy_targets.cfg`. It allows access to the standard master services
on localhost.

Add to `device_db.py`:

```python
device_db["wsproxy"] = {
    "type": "controller",
    "host": "localhost",
    "port": 1072,
    "target_name": "wsproxy",
    "command": (
        "artiq_wsproxy --port-control {port} --bind lab-server "
        "--allowed-targets /absolute/path/to/wsproxy_targets.cfg"
    ),
}
```

Replace `lab-server` with this machine’s network hostname or IP address,
and use the actual absolute path to your targets file.

--bind lab-server makes the proxy reachable from other computers.
Without it, the proxy listens only on localhost.

## Start the proxy

Reload the device database:

```sh
artiq_client scan-devices
```

Start a controller manager if one is not already running:

```sh
artiq_ctlmgr
```

It starts and supervises the proxy. The `artiq_wsproxy` command must be
available in its environment; it is provided by artiq-comtools.

See [ARTIQ’s controller-manager documentation](https://m-labs.hk/artiq/manual/using_data_interfaces.html#non-rtio-devices-and-the-controller-manager)
for other arrangements.
