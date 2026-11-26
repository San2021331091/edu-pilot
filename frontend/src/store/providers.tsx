'use client';

import { useEffect, useRef } from 'react';
import { Provider } from 'react-redux';
import { Toaster } from 'sonner';
import { makeStore, AppStore } from './index';
import { useRefreshMutation } from './api';
import { setGuest, setSession } from './auth-slice';
import { useAppDispatch } from './hooks';

function AuthBootstrap() {
  const [refresh] = useRefreshMutation();
  const dispatch = useAppDispatch();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    refresh().unwrap().then((session) => dispatch(setSession(session))).catch(() => dispatch(setGuest()));
  }, [refresh, dispatch]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const storeRef = useRef<AppStore | null>(null);
  if (!storeRef.current) storeRef.current = makeStore();
  return <Provider store={storeRef.current}><AuthBootstrap /><Toaster position="top-right" richColors closeButton /><div className="toast-region">{children}</div></Provider>;
}
