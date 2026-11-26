import { configureStore } from '@reduxjs/toolkit';
import authReducer from './auth-slice';
import { api } from './api';

export const makeStore = () => configureStore({ reducer: { auth: authReducer, [api.reducerPath]: api.reducer }, middleware: (getDefault) => getDefault().concat(api.middleware) });
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
