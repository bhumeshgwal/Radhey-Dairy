import pyautogui
import time
import random

pyautogui.FAILSAFE = False

print("Switch to Roblox in 5 seconds...")
time.sleep(5)
print("Clicking for 20 seconds!")

start = time.time()

while time.time() - start < 20:
    pyautogui.click()
    # 30 clicks per sec = 0.033 sec delay
    time.sleep(random.uniform(0.00030, 0.00036))

print("Done! 20 seconds complete.")