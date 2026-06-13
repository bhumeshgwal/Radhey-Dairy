import pyautogui
import time
import random

pyautogui.FAILSAFE = False  # add this

keys = ['w', 'a', 's', 'd']

while True:
    wait_time = random.randint(120, 300)
    print(f"Waiting {wait_time} sec...")
    time.sleep(wait_time)
    
    key = random.choice(keys)
    print(f"Pressing {key}...")
    pyautogui.keyDown(key)
    time.sleep(1)
    pyautogui.keyUp(key)