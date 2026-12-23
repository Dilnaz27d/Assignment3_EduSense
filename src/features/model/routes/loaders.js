import { data } from 'react-router-dom';
import { dispatchWithAbort, requireAccess } from '../../../shared/router/guards';
import { fetchModels, selectModelVersion } from '../model/modelSlice';

export const modelsLoader = (store) => async ({ request }) => {
  requireAccess(store, request, 'model:read');
  await dispatchWithAbort(store, request, fetchModels);
  return null;
};

// /model/:version — динамический параметр, например /model/v2.0
export const modelVersionLoader = (store) => async ({ request, params }) => {
  requireAccess(store, request, 'model:read');
  await dispatchWithAbort(store, request, fetchModels);
  const state = store.getState();
  if (state.model.status === 'succeeded' && !selectModelVersion(state, params.version)) {
    throw data({ message: `Model version "${params.version}" does not exist.` }, { status: 404 });
  }
  return null;
};
