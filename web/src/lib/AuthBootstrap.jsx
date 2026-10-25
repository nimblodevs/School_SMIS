import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from './authStore.js';

export function AuthBootstrap({ children }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubscribe = useAuthStore.subscribe((state, previousState) => {
      const currentIdentity =
        state.user?.id || state.user?.userId || state.user?.email;
      const previousIdentity =
        previousState.user?.id ||
        previousState.user?.userId ||
        previousState.user?.email;
      if (currentIdentity !== previousIdentity) queryClient.clear();
    });
    void useAuthStore.getState().initialize();
    return unsubscribe;
  }, [queryClient]);

  return children;
}
