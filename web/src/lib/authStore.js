import { create } from 'zustand';
import { authApi, AuthApiError } from './authApi.js';
import { hasSessionHint, setSessionHint } from './apiRequest.js';
// TODO(dev-mock): remove after development
import { DEV_MOCK_USER, devMockAuthApi } from '../dev/devMockData.js';
import {
  detectDevelopmentRuntime,
  isDevMockEnabled,
  isDevMockUser,
  setDevMockEnabled,
  setDevMockSessionActive,
} from '../dev/devMockState.js';

let initializationPromise;

export const useAuthStore = create((set, get) => ({
  user: null,
  isLoading: true,
  initializationError: '',

  initialize: () => {
    if (initializationPromise) return initializationPromise;
    initializationPromise = (async () => {
      // TODO(dev-mock): remove dev bootstrap branch after development
      const isDev = await detectDevelopmentRuntime();
      if (isDev && isDevMockEnabled() && !hasSessionHint()) {
        setDevMockSessionActive(true);
        const mockUser = devMockAuthApi.currentUser().data.user || DEV_MOCK_USER;
        set({ user: mockUser, initializationError: '' });
        return;
      }

      try {
        const result = await authApi.currentUser();
        setSessionHint(true);
        setDevMockSessionActive(false);
        set({ user: result.data.user || result.data, initializationError: '' });
      } catch (error) {
        setSessionHint(false);
        // TODO(dev-mock): remove dev fallback after development
        if (isDev && isDevMockEnabled()) {
          setDevMockSessionActive(true);
          set({ user: DEV_MOCK_USER, initializationError: '' });
          return;
        }
        if (error instanceof AuthApiError && error.status === 401) {
          set({ user: null, initializationError: '' });
          return;
        }
        set({ initializationError: error.message });
      }
    })().finally(() => set({ isLoading: false }));
    return initializationPromise;
  },

  retryInitialization: () => {
    initializationPromise = undefined;
    set({ isLoading: true, initializationError: '' });
    return get().initialize();
  },

  // TODO(dev-mock): remove after development
  enterDevMockSession: async () => {
    const isDev = await detectDevelopmentRuntime();
    if (!isDev) return null;
    setDevMockEnabled(true);
    setDevMockSessionActive(true);
    set({ user: DEV_MOCK_USER, isLoading: false, initializationError: '' });
    return DEV_MOCK_USER;
  },

  login: (credentials) => authApi.login(credentials),

  completeLogin: async (credentials) => {
    const result = await authApi.verifyLoginOtp(credentials);
    setSessionHint(true);
    setDevMockSessionActive(false);
    set({ user: result.data.user, initializationError: '' });
    return result.data.user;
  },

  resendLoginOtp: async (challengeToken) => {
    const result = await authApi.resendLoginOtp(challengeToken);
    return result.data;
  },

  logout: async () => {
    setSessionHint(false);
    // TODO(dev-mock): remove dev mock branch after development
    if (isDevMockUser(get().user)) {
      setDevMockEnabled(false);
      setDevMockSessionActive(false);
      set({ user: null });
      return;
    }
    await authApi.logout();
    setDevMockSessionActive(false);
    set({ user: null });
  },

  refreshUser: async () => {
    try {
      const result = await authApi.currentUser();
      const user = result.data.user || result.data;
      if (isDevMockUser(user)) {
        setDevMockSessionActive(true);
      } else {
        setSessionHint(true);
        setDevMockSessionActive(false);
      }
      set({ user, initializationError: '' });
      return user;
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) {
        setSessionHint(false);
        if (isDevMockEnabled() && isDevMockUser(get().user)) {
          return get().user;
        }
        set({ user: null, initializationError: '' });
        return null;
      }
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  stopImpersonation: async () => {
    const result = await authApi.stopImpersonation();
    set({ user: result.data.user, initializationError: '' });
    return result.data.user;
  },

  setUser: (user) => set({ user }),
}));

if (typeof window !== 'undefined') {
  window.addEventListener('schoolSmisSessionExpired', () => {
    setSessionHint(false);
    if (isDevMockUser(useAuthStore.getState().user)) return;
    useAuthStore.setState({ user: null, initializationError: '' });
  });
}
