import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  notifyError,
  notifyInfo,
  notifySuccess,
  notifyWarning,
} from '../../lib/notifications.js';

export function AuthToastListener() {
  const location = useLocation();
  const navigate = useNavigate();
  const lastFeedback = useRef(null);
  const feedback = location.state?.authFeedback;

  useEffect(() => {
    if (!feedback?.message || lastFeedback.current === feedback) return;
    lastFeedback.current = feedback;

    switch (feedback.type) {
      case 'error':
        notifyError(feedback.message);
        break;
      case 'warning':
        notifyWarning(feedback.message);
        break;
      case 'info':
        notifyInfo(feedback.message);
        break;
      case 'success':
        notifySuccess(feedback.message);
        break;
      default:
        break;
    }

    navigate(`${location.pathname}${location.search}${location.hash}`, {
      replace: true,
      state: { ...location.state, authFeedback: null },
    });
  }, [feedback, location, navigate]);

  return null;
}
