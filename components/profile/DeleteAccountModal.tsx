'use client';

import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/lib/state/auth-context';
import { useSubscription } from '@/lib/state/subscription-context';
import { AdsManager } from '@/lib/ads/ads-manager';
import {
  AlertTriangle,
  Trash2,
  Lock,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user, deleteAccount } = useAuth();
  const { userSubscription, currentPlan } = useSubscription();

  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState('');
  const [requiresReauth, setRequiresReauth] = useState(false);
  const [reauthProvider, setReauthProvider] = useState<'password' | 'google.com' | 'other' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Protect account deletion flow from any interstitial or banner triggers
  useEffect(() => {
    AdsManager.setProtectedFlow('account_deletion', isOpen);
    return () => {
      AdsManager.setProtectedFlow('account_deletion', false);
    };
  }, [isOpen]);

  // Reset form state whenever modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setConfirmText('');
      setPassword('');
      setReason('');
      setRequiresReauth(false);
      setReauthProvider(null);
      setError(null);
      setIsDeleting(false);
    }
  }, [isOpen]);

  const isConfirmed = confirmText.trim().toUpperCase() === 'DELETE';
  const hasActivePaidSub =
    user.isPremium ||
    userSubscription?.status === 'active' ||
    currentPlan.monthlyPrice > 0;

  const handleConfirmDelete = async (e?: React.FormEvent, useGoogleReauth = false) => {
    if (e) e.preventDefault();
    if (!isConfirmed) {
      setError('Please type DELETE in the confirmation box to proceed.');
      return;
    }

    if (requiresReauth && reauthProvider === 'password' && !password.trim()) {
      setError('Please enter your account password to verify your identity.');
      return;
    }

    setError(null);
    setIsDeleting(true);

    try {
      const result = await deleteAccount({
        password: password.trim() || undefined,
        reauthWithGoogle: useGoogleReauth,
        reason: reason.trim() || undefined,
      });

      if (result.success) {
        onClose();
        return;
      }

      if (result.requiresReauth) {
        setRequiresReauth(true);
        setReauthProvider(result.authProvider || 'password');
      }
      setError(result.error || 'Could not complete account deletion. Please try again.');
    } catch (err: any) {
      setError(err?.message || 'Unexpected error while deleting your account.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isDeleting ? () => {} : onClose}
      title="Permanently Delete Account"
      size="sm"
      allowMaximize={false}
    >
      <form
        onSubmit={(e) => void handleConfirmDelete(e, false)}
        style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
      >
        {/* Warning Callout */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            padding: '14px',
            borderRadius: '12px',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
          }}
        >
          <AlertTriangle size={20} color="#F87171" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '13px', lineHeight: 1.55, color: '#FECACA' }}>
            <strong style={{ display: 'block', color: '#FFFFFF', marginBottom: '2px' }}>
              This action is permanent and cannot be undone.
            </strong>
            Deleting your AstroRashi account immediately erases your profile, birth charts, and stored history from this device and our cloud records.
          </div>
        </div>

        {/* Account Summary */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '10px',
            backgroundColor: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
            Account Scheduled for Deletion
          </span>
          <span style={{ fontSize: '14px', fontWeight: 700, color: '#FFFFFF' }}>
            {user.name || 'AstroRashi User'}
          </span>
          {user.email && (
            <span style={{ fontSize: '12.5px', color: '#94A3B8' }}>{user.email}</span>
          )}
        </div>

        {/* Data Removed Checklist */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Data that will be permanently deleted:
          </span>
          <ul
            style={{
              margin: 0,
              paddingLeft: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '5px',
              fontSize: '12.5px',
              color: '#CBD5E1',
              lineHeight: 1.5,
            }}
          >
            <li>Authentication account credentials and linked profile record</li>
            <li>Personal birth details and all saved family Kundli profiles</li>
            <li>Saved astrology calculations, generated reports, and AI chat history</li>
            <li>Cached local preferences and active session data</li>
          </ul>
        </div>

        {/* Subscription Notice */}
        {hasActivePaidSub && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              padding: '12px',
              borderRadius: '10px',
              backgroundColor: 'rgba(249, 115, 22, 0.1)',
              border: '1px solid rgba(249, 115, 22, 0.3)',
              fontSize: '12px',
              color: '#FED7AA',
              lineHeight: 1.5,
            }}
          >
            <ShieldAlert size={16} color="#FB923C" style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>
              <strong>Active Subscription Notice:</strong> Deleting your app account does not automatically cancel an active Google Play Store subscription. Please also cancel in Google Play Store &rarr; Subscriptions to prevent future billing.
            </span>
          </div>
        )}

        {/* Optional Feedback */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label
            htmlFor="delete-account-reason"
            style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--text-secondary)' }}
          >
            Reason for leaving (optional)
          </label>
          <select
            id="delete-account-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isDeleting}
            style={{
              width: '100%',
              padding: '10px 12px',
              backgroundColor: '#1E1F26',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              borderRadius: '10px',
              color: '#FFFFFF',
              fontSize: '13px',
              outline: 'none',
            }}
          >
            <option value="">Select a reason (optional)</option>
            <option value="No longer using the app">No longer using the app</option>
            <option value="Privacy preferences">Privacy preferences</option>
            <option value="Created a duplicate account">Created a duplicate account</option>
            <option value="Switching to another service">Switching to another service</option>
            <option value="Other">Other</option>
          </select>
        </div>

        {/* Confirmation Input */}
        <Input
          label="Type DELETE to confirm permanent account deletion"
          placeholder="DELETE"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          disabled={isDeleting}
          autoComplete="off"
          icon={isConfirmed ? <CheckCircle2 size={16} color="#34C759" /> : <Trash2 size={16} />}
        />

        {/* Conditional Re-authentication UI if Firebase requires recent login */}
        {requiresReauth && reauthProvider === 'password' && (
          <Input
            label="Verify Password to Continue"
            type="password"
            placeholder="Enter your account password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isDeleting}
            icon={<Lock size={16} />}
            required
          />
        )}

        {error && (
          <div
            role="alert"
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              backgroundColor: 'rgba(239, 68, 68, 0.14)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#FCA5A5',
              fontSize: '12.5px',
              lineHeight: 1.45,
            }}
          >
            {error}
          </div>
        )}

        {/* Action Buttons */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '10px',
            marginTop: '4px',
            flexWrap: 'wrap',
          }}
        >
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </Button>

          {requiresReauth && reauthProvider === 'google.com' ? (
            <Button
              type="button"
              loading={isDeleting}
              disabled={!isConfirmed || isDeleting}
              onClick={() => void handleConfirmDelete(undefined, true)}
              icon={<Trash2 size={15} />}
              style={{
                background: '#DC2626',
                borderColor: '#DC2626',
                color: '#FFFFFF',
              }}
            >
              Verify with Google &amp; Delete
            </Button>
          ) : (
            <Button
              type="submit"
              loading={isDeleting}
              disabled={!isConfirmed || isDeleting}
              icon={<Trash2 size={15} />}
              style={{
                background: isConfirmed ? '#DC2626' : '#7F1D1D',
                borderColor: isConfirmed ? '#DC2626' : '#7F1D1D',
                color: '#FFFFFF',
              }}
            >
              {requiresReauth ? 'Verify & Delete Account' : 'Permanently Delete Account'}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
};
