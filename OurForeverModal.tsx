import type { DoorInfo } from '../../types/universe';
import { OurForeverGarden } from '../forever/OurForeverGarden';

interface OurForeverModalProps {
  door: DoorInfo;
  onClose: () => void;
}

export function OurForeverModal({ door: _door, onClose }: OurForeverModalProps) {
  return <OurForeverGarden onClose={onClose} />;
}
