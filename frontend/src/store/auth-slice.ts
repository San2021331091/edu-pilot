import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AuthSession, User } from '@/types';

type AuthState = { status: 'unknown' | 'authenticated' | 'guest'; user: User | null; accessToken: string | null };
const initialState: AuthState = { status: 'unknown', user: null, accessToken: null };

const authSlice = createSlice({
  name: 'auth', initialState,
  reducers: {
    setSession(state, action: PayloadAction<AuthSession>) { state.status = 'authenticated'; state.user = action.payload.user; state.accessToken = action.payload.accessToken; },
    clearSession(state) { state.status = 'guest'; state.user = null; state.accessToken = null; },
    setGuest(state) { state.status = 'guest'; state.user = null; state.accessToken = null; },
    updateUser(state, action: PayloadAction<Partial<User>>) { if (state.user) state.user = { ...state.user, ...action.payload }; },
  },
});

export const { setSession, clearSession, setGuest, updateUser } = authSlice.actions;
export default authSlice.reducer;
