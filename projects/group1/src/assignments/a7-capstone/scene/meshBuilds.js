import {Mesh} from "@/lib/webgpu.js";

// this is what will be generating a 1x1x1 unit cube centered at [0,0,0] with outward surface normals. Just like classroom assignemnt./**
// Vertex layout: [x, y, z, nx, ny, nz] -> 6 floats (24 bytes) per vertex.
// stole this from assignment 4 

export function createCube(device) {
  // Position (3) + Normal (3) per vertex
  const vertices = new Float32Array([
    // +Z front
   // Position          Normal     UV
    -0.5, -0.5,  0.5,   0, 0, 1,   0, 1,
    0.5, -0.5,  0.5,   0, 0, 1,   1, 1,
    0.5,  0.5,  0.5,   0, 0, 1,   1, 0,
    -0.5,  0.5,  0.5,   0, 0, 1,   0, 0,
    // -Z back
     0.5, -0.5, -0.5,   0,  0, -1,  0, 1,
     -0.5, -0.5, -0.5,  0,  0, -1,  1, 1,
     -0.5,  0.5, -0.5,  0,  0, -1,  1, 0,    
     0.5,  0.5, -0.5,   0,  0, -1,  0, 0,
    // +Y top
    -0.5,  0.5,  0.5,   0,  1,  0,  0, 1,  
    0.5,  0.5,  0.5,    0,  1,  0,  1, 1,
    0.5,  0.5, -0.5,    0,  1,  0,  1, 0, 
    -0.5,  0.5, -0.5,   0,  1,  0,  0, 0,
    // -Y bottom
    -0.5, -0.5, -0.5,  0, -1,  0,  0, 1,  
    0.5, -0.5, -0.5,   0, -1,  0,  1, 1,
    0.5, -0.5,  0.5,   0, -1,  0,  1, 0,
    -0.5, -0.5,  0.5,  0, -1,  0,  0, 0, 
    // +X right
    0.5, -0.5,  0.5,   1, 0, 0,   0, 1,
    0.5, -0.5, -0.5,   1, 0, 0,   1, 1,
    0.5,  0.5, -0.5,   1, 0, 0,   1, 0,
    0.5,  0.5,  0.5,   1, 0, 0,   0, 0,

    // -X left
    -0.5, -0.5, -0.5,  -1, 0, 0,   0, 1,
    -0.5, -0.5,  0.5,  -1, 0, 0,   1, 1,
    -0.5,  0.5,  0.5,  -1, 0, 0,   1, 0,
    -0.5,  0.5, -0.5,  -1, 0, 0,   0, 0,
      ]);
// two triangles (6 inidices) per cube = 36 total indicies 
  const indices = new Uint16Array([
     0,  1,  2,  0,  2,  3,
     4,  5,  6,  4,  6,  7,
     8,  9, 10,  8, 10, 11,
    12, 13, 14, 12, 14, 15,
    16, 17, 18, 16, 18, 19,
    20, 21, 22, 20, 22, 23,
  ]);

  return new Mesh(device, { vertices, indices }); // upload vertex and index arrays to GPU Buffers via helpers
}



/* a 2D long diamond shaped window, facing inwards toward camera, at back of lab space  */
export function createWindow(device){
  // Position (3) + Normal (3) per vertex
const vertices = new Float32Array([
    // Position         Normal     UV
     0, 7,   -7.5,      0, 0, 1,   0.5, 0,
    -1, 5.5, -7.5,      0, 0, 1,   0, 0.2143,
     1, 5.5, -7.5,      0, 0, 1,   1, 0.2143,
    -1, 1.5, -7.5,      0, 0, 1,   0, 0.7857,
     1, 1.5, -7.5,      0, 0, 1,   1, 0.7857,
     0, 0,   -7.5,      0, 0, 1,   0.5, 1,
]);
  const indices = new Uint16Array([
    2, 0, 1, 
    2, 1, 3, 
    2, 3, 4, 
    4, 3, 5,
  ])

  return new Mesh(device, { vertices, indices });
}

/* creates speare geometry, with latitude and longitude as y and x*/
export function createSphere(device) {
  // Position (3) + Normal (3) per vertex
    const R = .6;
    const LAT_BANDS = 24;
    const LON_BANDS = 48;

    const vertices = [];

    for (let i = 0; i <= LAT_BANDS; i++) {
      const theta = (i / LAT_BANDS) * Math.PI;

      for (let j = 0; j <= LON_BANDS; j++) {
        const phi = (j / LON_BANDS) * 2 * Math.PI;

        const nx = Math.sin(theta) * Math.sin(phi);
        const ny = Math.cos(theta);
        const nz = Math.sin(theta) * Math.cos(phi);

        //const color = [nx * .5 + 0.5, ny * .5 + 0.5, nz * .5 + 0.5];

        const u = j / LON_BANDS;
        const v = i / LAT_BANDS;

      vertices.push(R * nx, R * ny, R * nz, nx, ny, nz, u, v);
      }
    }

    const indices = [];

    const ROW_LENGTH = LON_BANDS + 1; // How many values(columns) per row.

    for (let i = 0; i < LAT_BANDS; i++) {
      for (let j = 0; j < LON_BANDS; j++) {
        const a = i * ROW_LENGTH + j;
        const b = a + 1;
        const c = a + ROW_LENGTH;
        const d = c + 1;

        if (i !== LAT_BANDS - 1) indices.push(a, c, d); // South pole
        if (i !== 0) indices.push(a, d, b); // North pole
      }
    }

    return new Mesh(device, { 
      vertices: new Float32Array(vertices),
      indices: new Uint16Array(indices)
     });
}

/** Generates a 3D hollow gimbal ring in the XY plane for placeholder hierarchy testing. got this all from assignment */
export function createRing(device, radius = 1.0, tube = 0.06, segments = 36) {
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    for (let j = 0; j < 4; j++) {
      const phi = (j / 4) * Math.PI * 2 + Math.PI / 4;
      const rOff = Math.cos(phi) * tube;
      const zOff = Math.sin(phi) * tube;

      const x = (radius + rOff) * cosT;
      const y = (radius + rOff) * sinT;
      const z = zOff;

      const nx = Math.cos(phi) * cosT;
      const ny = Math.cos(phi) * sinT;
      const nz = Math.sin(phi);
// World-space vertex position + outward tube normal
    const u = i / segments;
    const v = j / 4;

    positions.push(x, y, z, nx, ny, nz, u, v);
  }
}
// Connect adjacent ring cross-sections into quads (2 triangles each)
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < 4; j++) {
      const a = i * 4 + j;
      const b = i * 4 + ((j + 1) % 4);
      const c = (i + 1) * 4 + ((j + 1) % 4);
      const d = (i + 1) * 4 + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  return new Mesh(device, {
    vertices: new Float32Array(positions),
    indices: new Uint16Array(indices),
  });
}


/* a ridiculously complicated crystal to be in the middle of the scene. Seriously this thing is WILD*/
export function createCrystal(device){
  // Position (3) + Normal (3) per vertex
    const originalVertices = new Float32Array([
      // ---------triangle A------------
      0  ,   1,   0,   -0.468, 0.468, 0.75,      -0.5,  0.5,  0.0,   -0.468, 0.468, 0.75, 
      0  , 0.2, 0.5,   -0.468, 0.468, 0.75, 
      // ---------triangle B------------ 
      0  ,   1,   0,    0.468, 0.468, 0.75,       0.0,  0.2,  0.5,    0.468, 0.468, 0.75,
      0.5, 0.5, 0.0,    0.468, 0.468, 0.75, 
      // ---------triangle C------------     
      -0.5,0.5, 0.0,   -0.707, 0.000, 0.707,     -0.2, -0.2,  0.3,   -0.707, 0.000, 0.707,
      0.0, 0.2, 0.5,   -0.707, 0.000, 0.707, 
      // ---------triangle D------------ 
      -0.5,0.5, 0.0,   -0.546, 0.121, 0.829,     -0.4, -0.4,  0.0,   -0.546, 0.121, 0.829, 
      -0.2,-0.2,0.3,   -0.546, 0.121, 0.829,
      // ---------triangle E------------ 
      -0.4, -0.4, 0,   -0.346, -0.404, 0.847,     0.0, -1.0,  0.0,   -0.346, -0.404, 0.847,
      -0.2,-0.2,0.3,   -0.346, -0.404, 0.847, 
      // ---------triangle F------------ 
      0.0, 0.2, 0.5,   -0.152, -0.380, 0.912,    -0.2, -0.2,  0.3,   -0.152, -0.380, 0.912,
      0.0,-1.0, 0.0,   -0.152, -0.380, 0.912, 
      // ---------triangle G------------ 
      0.0, 0.2, 0.5,    0.474, -0.338, 0.813,     0.0, -1.0,  0.0,    0.474, -0.338, 0.813,
      0.2, 0.0, 0.3,    0.474, -0.338, 0.813,
      // ---------triangle H------------ 
      0.5, 0.5, 0.0,    0.707,  0.000, 0.707,     0.0,  0.2,  0.5,    0.707,  0.000, 0.707,
      0.2, 0.0, 0.3,    0.707,  0.000, 0.707, 
      // ---------triangle I------------ 3, 5, 9
      0.5, 0.5, 0.0,    0.874, -0.291, 0.388,     0.2,  0.0,  0.3,    0.874, -0.291, 0.388, 
      0.0,-1.0, 0.0,    0.874, -0.291, 0.388,
      // ---------triangle J------------ 3, 9, 8
      0.5, 0.5, 0.0,    0.566, -0.189, 0.802,     0.0, -1.0,  0.0,    0.566, -0.189, 0.802,
      0.2,-0.8,-0.2,    0.566, -0.189, 0.802,
      // ---------triangle K------------ 0, 4, 3            START HERE FOR NEW PLACES
      0.0, 1.0, 0.0,   -0.313, -0.313, 0.896,     0.0, 0.0, -0.35,    -0.313, -0.313, 0.896,
      0.5, 0.5, 0.0,   -0.313, -0.313, 0.896,
      // ---------triangle L------------ 0, 1, 4
      0.0, 1.0, 0.0,    0.313, -0.313, 0.896,     -0.5, 0.5, 0.0,     0.313, -0.313, 0.896,
      0.0, 0.0,-0.35,   0.313, -0.313, 0.896,
      // ---------triangle M------------ 3, 4, 8
      0.5, 0.5, 0.0,    -0.579, 0.008, 0.815,    0.0, 0.0, -0.35,     -0.579, 0.008, 0.815,
      0.2, -0.8, -0.2,  -0.579, 0.008, 0.815,
      // ---------triangle N------------ 4, 1, 7
      0.0, 0.0, -0.35,  0.617, 0.068, 0.784,    -0.5, 0.5, 0.0,  0.617, 0.068, 0.784,
      -0.4, -0.4, 0.0,  0.617, 0.068, 0.784, 
      // ---------triangle O------------ 4, 9, 8
      0.0, 0.0,-0.35,  0.523, 0.281, 0.804,     0.0, -1.0, 0.0,    0.523, 0.281, 0.804,
      0.2, -0.8, -0.2, 0.523, 0.281, 0.804, 
      // ---------triangle P------------ 4, 7, 9
      0.0, 0.0,-0.35,  0.444, 0.296, 0.846,    -0.4,-0.4,0.0,   0.444, 0.296, 0.846, 
      0.0, -1.0, 0.0,   0.444, 0.296, 0.846,
    ])

    const vertices = [];

  for (let i = 0; i < originalVertices.length; i += 6) {
      const x = originalVertices[i];
      const y = originalVertices[i + 1];
      const z = originalVertices[i + 2];

      const nx = originalVertices[i + 3];
      const ny = originalVertices[i + 4];
      const nz = originalVertices[i + 5];

      const u = x + 0.5;
      const v = (1.0 - y) / 2.0;

      vertices.push(x, y, z, nx, ny, nz, u, v);
  }

    const indices = new Uint16Array([
        0,  1,  2,  3,  4,  5, 
        6,  7,  8,  9, 10, 11, 12,
       13, 14, 15, 16, 17, 18, 19, 
       20, 21, 22, 23, 24, 25, 26, 
       27, 28, 29, 30, 31, 32, 33, 
       34, 35, 36, 37, 38, 39, 40, 
       41, 42, 43, 44, 45, 46, 47, 

    ])

    return new Mesh(device, {
    vertices: new Float32Array(vertices),
    indices
});
  }
