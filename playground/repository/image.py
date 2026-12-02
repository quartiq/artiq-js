import time

import numpy as np

from artiq.experiment import EnvExperiment


class MovingSpot(EnvExperiment):
    """Moving image"""

    def build(self):
        self.setattr_device("ccb")

    def run(self):
        self.ccb.issue(
            "create_applet",
            "Moving spot",
            "${artiq_applet}image demo.image",
            group=["Demo", "Image"],
        )
        self.ccb.issue(
            "create_applet",
            "Frame",
            "${artiq_applet}big_number demo.image.frame",
            group=["Demo", "Image"],
        )

        rng = np.random.default_rng(42)
        y, x = np.mgrid[-1:1:64j, -1:1:64j]

        for frame in range(300):
            phase = frame / 20
            cx = 0.5 * np.cos(phase)
            cy = 0.5 * np.sin(phase)

            signal = np.exp(
                -((x - cx) ** 2 + (y - cy) ** 2) / (2 * 0.15**2)
            )
            image = np.clip(
                signal + rng.normal(0, 0.015, signal.shape),
                0,
                None,
            ).astype(np.float32)

            self.set_dataset("demo.image", image, broadcast=True)
            self.set_dataset("demo.image.frame", frame, broadcast=True)
            time.sleep(0.1)
