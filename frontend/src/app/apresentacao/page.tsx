import type { Metadata } from 'next';
import { Apresentacao } from '@/components/layout/Apresentacao';

export const metadata: Metadata = { title: 'Conheça o PRESCREVE-AI' };

export default function ApresentacaoPage() {
  return <Apresentacao />;
}
