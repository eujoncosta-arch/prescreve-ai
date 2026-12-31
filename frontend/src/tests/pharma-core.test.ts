// ============================================================
// PRESCREVE-AI — RM-06 pharma-core (Single Source of Truth) tests
// ============================================================

import { describe, it, expect } from 'vitest';
import { drugRepository, toFHIRMedication, ATC_SYSTEM } from '@/lib/pharma-core';
import { validateMigration } from '@/lib/pharma-core/validate';
import { getAllDrugs } from '@/lib/pharma-database';

describe('RM-06 · Drug Repository Layer', () => {
  it('migra 1:1 todos os QuickDrugs para DrugEntity', () => {
    expect(drugRepository.count()).toBe(getAllDrugs().length);
    expect(drugRepository.count()).toBeGreaterThan(300);
  });

  it('getById retorna a entidade canônica', () => {
    const e = drugRepository.getById('enalapril');
    expect(e).toBeDefined();
    expect(e!.activeIngredient.name).toBe('Enalapril');
    expect(e!.activeIngredient.moleculeId).toBe('mol:enalapril');
    expect(e!.activeIngredient.atc).toBeTruthy();
  });

  it('getByActiveIngredient agrega as variantes de contexto (RM-01 MED-01)', () => {
    const mid = drugRepository.getByActiveIngredient('midazolam');
    expect(mid.length).toBe(3);
    expect(mid.every((e) => !!e.clinicalContext)).toBe(true);
  });

  it('salt-agnóstico: encontra por molécula com sal', () => {
    const a = drugRepository.getByActiveIngredient('Besilato de Anlodipino');
    const b = drugRepository.getByActiveIngredient('anlodipino');
    expect(a.length).toBeGreaterThan(0);
    expect(a.map((e) => e.id)).toEqual(b.map((e) => e.id));
  });

  it('getByBrand resolve marca de referência ao laboratório canônico', () => {
    const jard = drugRepository.getByBrand('Jardiance');
    expect(jard.length).toBeGreaterThan(0);
    expect(jard[0].activeIngredient.moleculeId).toBe('mol:empagliflozina');
  });

  it('search encontra por princípio ativo, marca e classe', () => {
    expect(drugRepository.search('losartana').length).toBeGreaterThan(0);
    expect(drugRepository.search('jardiance').length).toBeGreaterThan(0);
  });

  it('cada entidade carrega o envelope de proveniência (RM-00)', () => {
    for (const e of drugRepository.getAll()) {
      expect(e.provenance).toBeDefined();
      expect(e.provenance.nivel_confianca).toBeTruthy();
      expect(e.dosageRules.length).toBeGreaterThan(0);
    }
  });
});

describe('RM-25 · adaptador FHIR (DrugEntity → Medication)', () => {
  it('projeta uma entidade em FHIR Medication com codificação ATC', () => {
    const e = drugRepository.getById('enalapril')!;
    const med = toFHIRMedication(e);
    expect(med.resourceType).toBe('Medication');
    expect(med.id).toBe('enalapril');
    expect(med.code.text).toBe('Enalapril');
    expect(med.code.coding?.some((c) => c.system === ATC_SYSTEM && c.code === e.activeIngredient.atc)).toBe(true);
    expect(med.ingredient.length).toBeGreaterThan(0);
    expect(med.ingredient[0].isActive).toBe(true);
  });

  it('toda entidade gera um Medication válido (id + code.text + ingrediente)', () => {
    for (const e of drugRepository.getAll()) {
      const med = toFHIRMedication(e);
      expect(med.id).toBeTruthy();
      expect(med.code.text.length).toBeGreaterThan(0);
      expect(med.ingredient[0].itemCodeableConcept.text.length).toBeGreaterThan(0);
    }
  });
});

describe('RM-06 · Validação da migração', () => {
  const report = validateMigration();

  it('paridade fonte↔canônico', () => {
    expect(report.migrated.ok).toBe(true);
    expect(report.migrated.totalEntities).toBe(report.source.totalQuickDrugs);
  });

  it('sem IDs canônicos duplicados', () => {
    expect(report.duplicates.duplicateIds).toHaveLength(0);
  });

  it('sem conflitos marca↔laboratório', () => {
    expect(report.conflicts.brandMultiLab).toHaveLength(0);
  });

  it('sem lacunas clínicas críticas (interações/dose/indicação/contraindicação)', () => {
    // RM-108: três essenciais cuja bula não traz interação a registrar. Lista fechada: lacuna nova reprova; não se inventa interação para zerar a conta.
    const semInteracao = drugRepository.getAll().filter((e) => e.interactions.length === 0).map((e) => e.id).sort();
    // RM-110: antifúngicos de uso local e nirsevimabe — bulas lidas sem interação descrita
    expect(semInteracao).toEqual(['clotrimazol-creme-dermatologico', 'fator_viii', 'isoconazol-dermatologico', 'isoconazol-vaginal', 'nirsevimabe', 'nistatina-creme-vaginal', 'nistatina-suspensao-oral', 'permetrina', 'sais_reidratacao_oral']);
    expect(report.summary.entitiesWithMissingClinicalData).toBe(semInteracao.length);
  });
});
