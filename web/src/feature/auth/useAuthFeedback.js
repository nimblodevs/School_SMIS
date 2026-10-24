import { useEffect } from 'react';
import { notifyError, notifySuccess } from '../../lib/notifications.js';

export function useAuthFeedback({ error, success }) {
  useEffect(() => {
    if (error) notifyError(error);
  }, [error]);

  useEffect(() => {
    if (success) notifySuccess(success);
  }, [success]);
}
