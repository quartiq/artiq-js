import math
import time

from artiq.experiment import EnvExperiment


class LiveSignals(EnvExperiment):
    """Live signals"""

    def build(self):
        self.setattr_device("ccb")

    def run(self):
        self.ccb.issue(
            "create_applet",
            "Signal",
            "${artiq_applet}big_number demo.signal --digit-count 4",
            group=["Demo", "Live signals"],
        )

        for step in range(300):
            self.set_dataset(
                "demo.signal",
                math.sin(step / 10),
                broadcast=True,
            )
            time.sleep(0.1)
