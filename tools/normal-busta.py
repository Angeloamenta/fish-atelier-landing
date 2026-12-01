"""Genera la normal map della pellicola della busta 3D (assets/img/hero/3d/normale.webp).

Rilievi: pieghe verticali che partono dalle saldature e si spengono verso il centro,
qualche avvallamento morbido sul corpo, la zigrinatura fine delle saldature.
Stessa proporzione della texture (768 x 868); SEAL come in src/hero3d.js.
"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

W, H = 768, 868
SEAL = 0.062
rng = np.random.default_rng(11)
v = np.linspace(1, 0, H)[:, None]          # 1 in alto, come la uv della busta
u = np.linspace(0, 1, W)[None, :]
height = np.zeros((H, W))

# avvallamenti morbidi sul corpo
height += gaussian_filter(rng.standard_normal((H, W)), 38) * 110

# pieghe verticali vicino alle saldature: rumore stirato in verticale, si spegne verso il centro
creases = gaussian_filter(rng.standard_normal((H, W)), (60, 2.2)) * 40
near_seal = np.exp(-np.minimum(np.abs(v - (1 - SEAL)), np.abs(v - SEAL)) / 0.07)
height += creases * near_seal

# saldature zigrinate (righe verticali fitte), piatte nel resto
in_seal = ((v > 1 - SEAL) | (v < SEAL)).astype(float)
height = height * (1 - in_seal) + in_seal * (np.sin(u * 2 * np.pi * 128) * 0.4)

gy, gx = np.gradient(height)
strength = 1.0
nx, ny, nz = -gx * strength, gy * strength, np.ones_like(height)
length = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
normal = np.stack([nx / length, ny / length, nz / length], axis=-1)
image = ((normal * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8)
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/img/hero/3d/normale.webp')
Image.fromarray(image).save(out, quality=90, method=6)
print(out, os.path.getsize(out) // 1024, 'KB')
