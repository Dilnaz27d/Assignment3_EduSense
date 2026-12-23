// Публичный API модуля «Модель» (реестр версий нейросетевой модели).
export { default as modelSlice } from './model/modelSlice';
export * from './model/modelSlice';
export { modelsLoader, modelVersionLoader } from './routes/loaders';
export { default as ModelPage } from './ui/ModelPage';
export { default as ModelDetails, ModelHint } from './ui/ModelDetails';
