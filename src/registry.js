export const model = {
  id: 'onnx-community/Kokoro-82M-v1.0-ONNX',
  revision: '1939ad2a8e416c0acfeecc08a694d14ef25f2231',
  license: 'Apache-2.0',
  files: {
    'config.json': [44, 'git:790faf216e7e3f490e71e8bc80df79ed8941101c'],
    'tokenizer.json': [3497, 'git:4280f55fc1c32211bc9bb4d55545759a00054ecd'],
    'tokenizer_config.json': [113, 'git:5c81e9a3a06db9139900d6ee5b60e8bb701ccb0b'],
    'onnx/model.onnx': [325532232, 'sha256:8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb'],
    'onnx/model_quantized.onnx': [92361116, 'sha256:fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478'],
    'voices/af_heart.bin': [522240, 'sha256:d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b'],
    'voices/af_bella.bin': [522240, 'sha256:f69d836209b78eb8c66e75e3cda491e26ea838a3674257e9d4e5703cbaf55c8b'],
    'voices/bf_emma.bin': [522240, 'sha256:669fe0647f9dd04fcab92f1439a40eeb4c8b4ab1f82e4996fe3d918ce4a63b73']
  }
};
export const voices = [
  { id:'af_heart', name:'Heart', accent:'American English', description:'Warm preset · listening validation pending' },
  { id:'af_bella', name:'Bella', accent:'American English', description:'Bright preset · listening validation pending' },
  { id:'bf_emma', name:'Emma', accent:'British English', description:'Measured preset · listening validation pending' }
];
