import time

import numpy as np

from artiq.experiment import EnvExperiment


class ResonanceScan(EnvExperiment):
    """Resonance scan"""

    def build(self):
        self.setattr_device("ccb")

    def run(self):
        self.ccb.issue(
            "create_applet",
            "Resonance",
            "${artiq_applet}plot_xy demo.scan.y"
            " --x demo.scan.x --fit demo.scan.model",
            group=["Demo", "Scan"],
        )
        self.ccb.issue(
            "create_applet",
            "Progress",
            "${artiq_applet}progress_bar demo.scan.progress",
            group=["Demo", "Scan"],
        )

        rng = np.random.default_rng(42)
        x = np.linspace(-5, 5, 101)
        model = 100 * np.exp(-0.5 * ((x - 0.7) / 0.8) ** 2) + 10
        measured = model + rng.normal(0, 3, len(x))

        for count in range(1, len(x) + 1):
            self.set_dataset("demo.scan.x", x[:count], broadcast=True)
            self.set_dataset(
                "demo.scan.y", measured[:count], broadcast=True
            )
            self.set_dataset(
                "demo.scan.model", model[:count], broadcast=True
            )
            self.set_dataset(
                "demo.scan.progress",
                100 * count / len(x),
                broadcast=True,
            )
            time.sleep(0.1)
