// Lädt den MediaPipe Face Landmarker (478 Punkte) zur Laufzeit vom CDN.
import { FaceLandmarker, FilesetResolver } from './lib-vision.js';
import { trianglesFromTesselation } from './mesh.js';

export const TASKS_VISION_VERSION = '1.4.0';
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

let filesetPromise = null;
const instances = { IMAGE: null, VIDEO: null };
const pending = { IMAGE: null, VIDEO: null };
export const info = { delegate: { IMAGE: '-', VIDEO: '-' } };

function fileset() {
  if (!filesetPromise) filesetPromise = FilesetResolver.forVisionTasks(WASM_URL);
  return filesetPromise;
}

async function create(runningMode, delegate) {
  return FaceLandmarker.createFromOptions(await fileset(), {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode,
    numFaces: 1,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false,
  });
}

/** runningMode: 'IMAGE' (Fotos) oder 'VIDEO' (Webcam). GPU zuerst, sonst CPU. */
export function getLandmarker(runningMode) {
  if (instances[runningMode]) return Promise.resolve(instances[runningMode]);
  if (!pending[runningMode]) {
    pending[runningMode] = (async () => {
      let lm;
      try {
        lm = await create(runningMode, 'GPU');
        info.delegate[runningMode] = 'GPU';
      } catch (err) {
        console.warn('GPU-Delegate ging nicht, nehme CPU:', err);
        lm = await create(runningMode, 'CPU');
        info.delegate[runningMode] = 'CPU';
      }
      instances[runningMode] = lm;
      return lm;
    })();
    pending[runningMode].catch(() => { pending[runningMode] = null; });
  }
  return pending[runningMode];
}

/** Erkennt Landmarks auf einem Bild (Canvas/Image). Gibt Array mit 478 {x,y,z} oder null. */
export async function detectImage(source) {
  const lm = await getLandmarker('IMAGE');
  const res = lm.detect(source);
  return res.faceLandmarks && res.faceLandmarks.length ? res.faceLandmarks[0] : null;
}

/** Dreiecke aus der offiziellen Tesselation (oder null, wenn das Format anders ist). */
export function officialTriangles() {
  return trianglesFromTesselation(FaceLandmarker.FACE_LANDMARKS_TESSELATION);
}
