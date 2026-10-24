import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  notifyError,
  notifyInfo,
  notifySuccess,
} from '../../lib/notifications.js';

export function AuthToastListener() {
  const location = useLocation();
  const navigate = useNavigate();
  const lastFeedback = useRef(null);
  const feedback = location.state?.authFeedback;

  useEffect(() => {
    if (!feedback?.message || lastFeedback.current === feedback) return;
    lastFeedback.current = feedback;

    if (feedback.type === 'error') notifyError(feedback.message);
    else if (feedback.type === 'info') notifyInfo(feedback.message);
    else notifySuccess(feedback.message);

    navigate(`${location.pathname}${location.search}${location.hash}`, {
      replace: true,
      state: { ...location.state, authFeedback: null },
    });
  }, [feedback, location, navigate]);

  return null;
}
