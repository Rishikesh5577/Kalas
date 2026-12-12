import { KitchenTicketBoard, type KitchenStationDto } from '../components/KitchenTicketBoard';
import type { KalasApiClient } from '../core/api';
import type { KitchenTicketDto } from '../core/contracts';

export function StationViewPage(props: {
  tickets: KitchenTicketDto[];
  stations: KitchenStationDto[];
  selectedStation: string;
  onSelectStation: (stationCode: string) => void;
  nowMs: number;
  api: KalasApiClient;
  onReload: () => Promise<void>;
  pushToast: (msg: string, kind?: 'info' | 'success' | 'error') => void;
}) {
  const filtered = props.tickets.filter(
    (kt) => kt.status !== 'CANCELLED' && (props.selectedStation === 'ALL' || kt.station === props.selectedStation)
  );

  return <KitchenTicketBoard {...props} title="Station View" tickets={filtered} />;
}
