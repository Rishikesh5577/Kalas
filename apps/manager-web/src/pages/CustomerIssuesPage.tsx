import { useState } from 'react';
import { PageHeader, StatusBadge } from '../core/ui';
import type { KalasApiClient } from '../core/api';
import type { FeedbackDto } from '../core/contracts';

export function CustomerIssuesPage({
  api,
  feedbacks,
  onReload,
  pushToast,
}: {
  api: KalasApiClient;
  feedbacks: FeedbackDto[];
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  return (
    <>
      <PageHeader title="Customer Complaints & Feedback" subtitle="Resolve customer issues and document outcomes." />
      <div className="k-grid k-grid-2">
        {feedbacks.map((fb) => (
          <div key={fb.id} className="k-card">
            <div className="k-between">
              <strong>{fb.customerName} · {fb.rating}/5 ★</strong>
              <StatusBadge status={fb.status} />
            </div>
            <p style={{ margin: '8px 0' }}>{fb.comment}</p>
            {fb.status === 'OPEN' ? (
              <div className="k-row">
                <input
                  className="k-input"
                  style={{ flex: 1 }}
                  placeholder="Resolution outcome..."
                  value={resolutionNotes[fb.id] ?? ''}
                  onChange={(e) => setResolutionNotes({ ...resolutionNotes, [fb.id]: e.target.value })}
                />
                <button type="button" className="k-btn k-btn-primary k-btn-sm" onClick={async () => {
                  await api.post(`/api/v1/feedback/${fb.id}/resolve`, { resolutionNote: resolutionNotes[fb.id] || 'Resolved with guest' });
                  pushToast('Issue resolved', 'success');
                  await onReload();
                }}>Resolve</button>
              </div>
            ) : (
              <div className="k-muted">Outcome: {fb.resolutionNote}</div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
