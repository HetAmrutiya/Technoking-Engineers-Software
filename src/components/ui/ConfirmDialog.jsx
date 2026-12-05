import { AlertTriangle } from 'lucide-react';
import Modal from './Modal';

export default function ConfirmDialog({ open, title = 'Are you sure?', message, confirmText = 'Delete', onConfirm, onClose, busy }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm"
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-danger" onClick={onConfirm} disabled={busy}>{busy ? 'Please wait…' : confirmText}</button>
      </>}>
      <div className="confirm">
        <div className="confirm-icon"><AlertTriangle size={22} /></div>
        <p>{message}</p>
      </div>
    </Modal>
  );
}
