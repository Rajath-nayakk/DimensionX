# Measurement Engine & Mathematics

## 1. WebXR 3D Spatial Measurement

Internal coordinates are captured in metres within `local-floor` (or `local`) WebXR reference space:

- **Euclidean Distance**: $d = \sqrt{(x_2-x_1)^2 + (y_2-y_1)^2 + (z_2-z_1)^2}$
- **Vertical Height**: $\Delta y = |y_2 - y_1|$
- **Horizontal Distance**: $d_{xz} = \sqrt{(x_2-x_1)^2 + (z_2-z_1)^2}$
- **Three-Point Angle**: $\theta = \arccos\left(\frac{\overrightarrow{BA} \cdot \overrightarrow{BC}}{\|\overrightarrow{BA}\|\|\overrightarrow{BC}\|}\right)$

### Multi-Frame Stabilization

`EndpointSampleBuffer` collects up to 15 hit-test samples per reticle position:
1. Resets immediately if the reticle moves $> 4.5\text{ cm}$ or surface normal rotates ($\cos\theta < 0.88$).
2. Computes component-wise median and rejects samples beyond $2.5 \times 1.4826 \times \text{MAD}$.
3. Reports real sample spread and viewer velocity; never fabricates confidence percentages.

## 2. Universal Reference Homography (Mode C)

Given 4 pixel corners $(x_i, y_i)$ of a flat coplanar reference object of known physical dimensions $(W, H)$ in metres, DimensionX solves the 8-DOF Direct Linear Transform (DLT) system via Gaussian elimination with partial pivoting for $H \in \mathbb{R}^{3\times 3}$ such that:

$$\begin{bmatrix} u' \\ v' \\ w' \end{bmatrix} = H \begin{bmatrix} x \\ y \\ 1 \end{bmatrix}, \quad (X, Y) = \left(\frac{u'}{w'}, \frac{v'}{w'}\right)$$

Any two points in the **same physical plane** map directly to metric coordinates $(X_1, Y_1)$ and $(X_2, Y_2)$ with Euclidean distance $\sqrt{(X_2-X_1)^2 + (Y_2-Y_1)^2}$.
