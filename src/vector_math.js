function eulerToMatrix(rx, ry, rz) {
    const cx = Math.cos(rx), sx = math.sin(rx);
    const cy = Math.cos(ry), sy = math.sin(ry);
    const cz = Math.cos(rz), sz = math.sin(rz);

    return [
        [cy * cz, -cy * sz, sy],
        [sx * sy * cz + cx * sz, -sx * sy * sz + cx * cz, -sx * cy],
        [-cx * sy * cz + sx * sz, cx * sy * sz + sx * cz, cx * cy]
      ];
}

function matrixToEuler(R) {
    const sy = Math.max(-1, Math.min(1, R[0][2])); //Clamp floating-point value
    const ry = Math.asin(sy);
    let rx, rz;

    //Check if ry is +/-90 degrees
    if (Math.abs(sy) < 0.99999) {
        rx = Math.atan2(-R[1][2], R[2][2]);
        rz = Math.atan2(-R[0][1], R[0][0]);
    } else {
        rx = Math.atan2(R[2][1], R[1][1]);
        rz = 0;
    }

    return [rx, ry, rz];
}

//Get position & rotation A relative to position & rotation B
export function getRelativeTransform(A, B) {
  // 1. Position offset in world space (A - B)
  const dx = A[0] - B[0];
  const dy = A[1] - B[1];
  const dz = A[2] - B[2];

  // 2. Build 3x3 rotation matrices
  const Ra = eulerToMatrix(A[3], A[4], A[5]);
  const Rb = eulerToMatrix(B[3], B[4], B[5]);

  // 3. Rotate position offset by inverse (transpose) of Rb: Rb^T * (pA - pB)
  const relX = Rb[0][0] * dx + Rb[1][0] * dy + Rb[2][0] * dz;
  const relY = Rb[0][1] * dx + Rb[1][1] * dy + Rb[2][1] * dz;
  const relZ = Rb[0][2] * dx + Rb[1][2] * dy + Rb[2][2] * dz;

  // 4. Relative rotation matrix: R_rel = Rb^T * Ra
  const Rrel = [,
 ,
    [0, 0, 0]
  ];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      // Note Rb[k][i] is the transpose of Rb[i][k]
      Rrel[i][j] = Rb[0][i] * Ra[0][j] + Rb[1][i] * Ra[1][j] + Rb[2][i] * Ra[2][j];
    }
  }

  // 5. Convert relative rotation matrix back to Euler angles
  const [relRx, relRy, relRz] = matrixToEuler(Rrel);

  return [relX, relY, relZ, relRx, relRy, relRz];
}
