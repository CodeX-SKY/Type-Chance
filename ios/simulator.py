"""Select a usable iPhone without hardcoding the runner's current model."""
import json
import re
import sys

devices = json.load(sys.stdin)["devices"]
for runtime in sorted(devices, key=lambda s: list(map(int, re.findall(r"\d+", s))), reverse=True):
    if ".iOS-" in runtime:
        for device in devices[runtime]:
            if device["name"].startswith("iPhone") and device["isAvailable"]:
                print(device["udid"])
                sys.exit(0)
sys.exit("No iPhone simulator runtime on this runner")
