import { combineSlices } from '@reduxjs/toolkit';
import authSlice from '../features/auth/model/authSlice';
import studentsSlice from '../features/students/model/studentsSlice';
import modelSlice from '../features/model/model/modelSlice';
import wellbeingSlice from '../features/wellbeing/model/wellbeingSlice';

// Корневой reducer. Срезы lazy-модулей (reports, admin) не импортируются здесь:
// они добавляются через slice.injectInto(rootReducer) в момент загрузки модуля.
export const rootReducer = combineSlices(authSlice, studentsSlice, modelSlice, wellbeingSlice).withLazyLoadedSlices();
