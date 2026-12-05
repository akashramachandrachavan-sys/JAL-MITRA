import type { Category } from './types';
import { getTaluk, getUlb, type AreaType } from './vijayapura';

export const DEPARTMENTS = ['ulb_water', 'rdwsd_gp', 'water_lab', 'ugd_sanitation'] as const;
export type DepartmentId = (typeof DEPARTMENTS)[number];

export const AUTHORITY_TIERS = [1, 2, 3] as const;
export type AuthorityTier = (typeof AUTHORITY_TIERS)[number];

export interface DepartmentInfo {
  id: DepartmentId;
  name_en: string;
  name_kn: string;
  short_en: string;
  short_kn: string;
  agency_en: string;
  agency_kn: string;
  summary_en: string;
  summary_kn: string;
}

export const DEPARTMENT_CATALOG: Record<DepartmentId, DepartmentInfo> = {
  ulb_water: {
    id: 'ulb_water',
    name_en: 'KUWSDB / Municipal Water Wing (Urban)',
    name_kn: 'KUWSDB / ನಗರ ನೀರು ಸರಬರಾಜು ವಿಭಾಗ',
    short_en: 'Municipal Water',
    short_kn: 'ನಗರ ನೀರು ಸರಬರಾಜು',
    agency_en: 'VMC / TMC / TP & KUWSDB',
    agency_kn: 'ಮಹಾನಗರ ಪಾಲಿಕೆ / ಪುರಸಭೆ / KUWSDB',
    summary_en: 'Repairs urban drinking water pipelines, valves, overhead tanks, and supply pressure.',
    summary_kn: 'ನಗರ ಪ್ರದೇಶದ ಕುಡಿಯುವ ನೀರಿನ ಪೈಪ್‌ಲೈನ್, ವಾಲ್ವ್, ಟ್ಯಾಂಕ್ ಮತ್ತು ಪೂರೈಕೆ ದುರಸ್ತಿ.',
  },
  rdwsd_gp: {
    id: 'rdwsd_gp',
    name_en: 'RDWSD & Gram Panchayat (Rural)',
    name_kn: 'ಗ್ರಾಮೀಣ ಕುಡಿಯುವ ನೀರು (RDWSD) ಮತ್ತು ಗ್ರಾ.ಪಂ.',
    short_en: 'RDWSD & Gram Panchayat',
    short_kn: 'RDWSD ಮತ್ತು ಗ್ರಾ.ಪಂ.',
    agency_en: 'Gram Panchayat PDO & RDWSD',
    agency_kn: 'ಗ್ರಾ.ಪಂ. PDO ಮತ್ತು RDWSD',
    summary_en: 'Operates rural borewells, village overhead tanks, and Jal Jeevan Mission (JJM) taps.',
    summary_kn: 'ಗ್ರಾಮೀಣ ಬೋರ್‌ವೆಲ್, ಓವರ್‌ಹೆಡ್ ಟ್ಯಾಂಕ್ ಮತ್ತು ಜಲ ಜೀವನ್ ಮಿಷನ್ (JJM) ನಲ್ಲಿಗಳ ನಿರ್ವಹಣೆ.',
  },
  water_lab: {
    id: 'water_lab',
    name_en: 'Water Quality & Public Health Lab (JJM)',
    name_kn: 'ಜಲ ಗುಣಮಟ್ಟ ಪ್ರಯೋಗಾಲಯ ಮತ್ತು ಆರೋಗ್ಯ ವಿಭಾಗ',
    short_en: 'Water Quality Lab',
    short_kn: 'ಜಲ ಗುಣಮಟ್ಟ ಪ್ರಯೋಗಾಲಯ',
    agency_en: 'RDW&SD WQMIS Lab & DHO (IDSP)',
    agency_kn: 'RDW&SD ಪ್ರಯೋಗಾಲಯ ಮತ್ತು DHO',
    summary_en: 'Tests pH, residual chlorine, turbidity, and bacteria (FTK/Lab) and clears water safety.',
    summary_kn: 'pH, ಕ್ಲೋರಿನ್, ಕಲ್ಮಶ ಮತ್ತು ಬ್ಯಾಕ್ಟೀರಿಯಾ (FTK/ಲ್ಯಾಬ್) ಪರೀಕ್ಷಿಸಿ ನೀರಿನ ಸುರಕ್ಷತೆ ದೃಢೀಕರಿಸುತ್ತದೆ.',
  },
  ugd_sanitation: {
    id: 'ugd_sanitation',
    name_en: 'UGD & Sanitation Wing',
    name_kn: 'ಒಳಚರಂಡಿ (UGD) ಮತ್ತು ನೈರ್ಮಲ್ಯ ವಿಭಾಗ',
    short_en: 'UGD & Sanitation',
    short_kn: 'UGD ಮತ್ತು ನೈರ್ಮಲ್ಯ',
    agency_en: 'ULB UGD / Health Inspector · GP SBM-G',
    agency_kn: 'ನಗರ UGD / ಆರೋಗ್ಯ ನಿರೀಕ್ಷಕ · ಗ್ರಾ.ಪಂ. SBM-G',
    summary_en: 'Stops underground drainage leaks, sewage overflow, and cross-contamination into water lines.',
    summary_kn: 'ಒಳಚರಂಡಿ ಸೋರಿಕೆ, ಕೊಳಚೆ ನೀರು ಮಿಶ್ರಣ ಮತ್ತು ಚರಂಡಿ ಅತಿಕ್ರಮಣಗಳನ್ನು ತಡೆಯುತ್ತದೆ.',
  },
};

export interface DepartmentRoutingPlan {
  primary_dept: DepartmentId;
  current_dept: DepartmentId;
  next_dept: DepartmentId | null;
  dept_pipeline: DepartmentId[];
  authority_tier: AuthorityTier;
}

/**
 * Real-world Vijayapura multi-department routing rules:
 * - Urban supply/leaks -> Municipal Water Wing (`ulb_water`)
 * - Rural supply/leaks -> RDWSD & Gram Panchayat (`rdwsd_gp`)
 * - Contamination (muddy, smell/taste, tank) -> Local Engineering Wing cleans/flushes -> Water Quality Lab clears safety
 * - Sewage mixing (critical) -> UGD & Sanitation stops sewage ingress -> Water Supply repairs & flushes -> Water Quality Lab certifies
 */
export function resolveDepartmentRouting(areaType: AreaType, category: Category): DepartmentRoutingPlan {
  const waterWing: DepartmentId = areaType === 'urban' ? 'ulb_water' : 'rdwsd_gp';

  if (category === 'sewage_mixing') {
    const pipeline: DepartmentId[] = ['ugd_sanitation', waterWing, 'water_lab'];
    return {
      primary_dept: 'ugd_sanitation',
      current_dept: 'ugd_sanitation',
      next_dept: waterWing,
      dept_pipeline: pipeline,
      authority_tier: 2, // Critical cross-department issue starts at Zone AEE / Taluk EO + AEE tier
    };
  }

  if (category === 'muddy_water' || category === 'bad_smell_taste' || category === 'tank_contamination') {
    const pipeline: DepartmentId[] = [waterWing, 'water_lab'];
    return {
      primary_dept: waterWing,
      current_dept: waterWing,
      next_dept: 'water_lab',
      dept_pipeline: pipeline,
      authority_tier: category === 'tank_contamination' ? 2 : 1,
    };
  }

  return {
    primary_dept: waterWing,
    current_dept: waterWing,
    next_dept: null,
    dept_pipeline: [waterWing],
    authority_tier: 1,
  };
}

export function getNextDeptInPipeline(
  pipeline: readonly DepartmentId[],
  currentDept: DepartmentId,
): DepartmentId | null {
  const idx = pipeline.indexOf(currentDept);
  if (idx === -1 || idx + 1 >= pipeline.length) return null;
  return pipeline[idx + 1] ?? null;
}

export function getTierLabel(tier: AuthorityTier, lang: 'en' | 'kn'): string {
  if (lang === 'kn') {
    if (tier === 1) return 'ಹಂತ 1 · ಸ್ಥಳೀಯ ಕಚೇರಿ';
    if (tier === 2) return 'ಹಂತ 2 · ತಾಲೂಕು / ನಗರ ಸಂಸ್ಥೆ ಮುಖ್ಯಸ್ಥರು';
    return 'ಹಂತ 3 · ಜಿಲ್ಲಾ ಮಟ್ಟದ ಅಧಿಕಾರಿ';
  }
  if (tier === 1) return 'Tier 1 · Local Office';
  if (tier === 2) return 'Tier 2 · Taluk / ULB Head';
  return 'Tier 3 · District Authority';
}

export function getHandlingOfficeLabel(
  loc: {
    taluk_id: string;
    area_type: AreaType;
    ulb_id?: string | null;
    village_name?: string | null;
  },
  dept: DepartmentId,
  tier: AuthorityTier,
  lang: 'en' | 'kn',
): { office: string; officerTitle: string } {
  const taluk = getTaluk(loc.taluk_id);
  const talukName = taluk ? (lang === 'kn' ? taluk.name_kn : taluk.name_en) : loc.taluk_id;
  const ulb = loc.ulb_id ? getUlb(loc.ulb_id)?.ulb : undefined;
  const ulbName = ulb ? (lang === 'kn' ? ulb.name_kn : ulb.name_en) : talukName;
  const villageName = loc.village_name ?? talukName;

  if (dept === 'water_lab') {
    if (tier === 3) {
      return lang === 'kn'
        ? {
            office: 'ಜಿಲ್ಲಾ ಆರೋಗ್ಯ ಮತ್ತು ಕಣ್ಗಾವಲು ಕಚೇರಿ (DHO / IDSP), ವಿಜಯಪುರ',
            officerTitle: 'ಜಿಲ್ಲಾ ಆರೋಗ್ಯಾಧಿಕಾರಿ (DHO) & ಜಿಲ್ಲಾ ಜಲ ಪ್ರಯೋಗಾಲಯ',
          }
        : {
            office: 'District Health & Surveillance Office (DHO / IDSP), Vijayapura',
            officerTitle: 'District Health Officer (DHO) & District Lab Lead',
          };
    }
    if (loc.taluk_id === 'indi') {
      return lang === 'kn'
        ? {
            office: 'RDW&SD ಉಪ-ವಿಭಾಗೀಯ ಜಲ ಗುಣಮಟ್ಟ ಪ್ರಯೋಗಾಲಯ, ಇಂಡಿ',
            officerTitle: 'ಪ್ರಯೋಗಾಲಯ ರಸಾಯನಶಾಸ್ತ್ರಜ್ಞ / ತಾಂತ್ರಿಕ ಸಹಾಯಕ',
          }
        : {
            office: 'RDW&SD Sub-Divisional Water Quality Lab, Indi',
            officerTitle: 'Lab Analyst / WQMIS Officer',
          };
    }
    return lang === 'kn'
      ? {
          office: 'RDW&SD ಜಿಲ್ಲಾ ಜಲ ಗುಣಮಟ್ಟ ಪ್ರಯೋಗಾಲಯ, ಕನಕದಾಸ ಬಡಾವಣೆ, ವಿಜಯಪುರ',
          officerTitle: 'ಜಿಲ್ಲಾ ಜಲ ವಿಶ್ಲೇಷಕ / FTK ಮೇಲ್ವಿಚಾರಕ',
        }
      : {
          office: 'RDW&SD District Water Quality Lab, Kanakadasa Badavane, Vijayapura',
          officerTitle: 'District Water Analyst / FTK Supervisor',
        };
  }

  if (dept === 'ugd_sanitation') {
    if (loc.area_type === 'urban') {
      if (tier === 3) {
        return lang === 'kn'
          ? {
              office: `${ulbName} · KUWSDB & DUDCell ವಿಭಾಗ`,
              officerTitle: 'ಕಾರ್ಯನಿರ್ವಾಹಕ ಅಭಿಯಂತರರು (EE - UGD) / ಯೋಜನಾ ನಿರ್ದೇಶಕರು',
            }
          : {
              office: `${ulbName} · KUWSDB & DUDCell`,
              officerTitle: 'Executive Engineer (EE - UGD) / PD DUDCell',
            };
      }
      if (tier === 2) {
        return lang === 'kn'
          ? {
              office: `${ulbName} · UGD ಮತ್ತು ಆರೋಗ್ಯ ವಿಭಾಗ`,
              officerTitle: ulb?.type === 'CC' ? 'ವಲಯ AEE (UGD)' : 'ಮುಖ್ಯಾಧಿಕಾರಿ (Chief Officer)',
            }
          : {
              office: `${ulbName} · UGD & Sanitation Wing`,
              officerTitle: ulb?.type === 'CC' ? 'Zone AEE (UGD)' : 'Chief Officer (ULB)',
            };
      }
      return lang === 'kn'
        ? {
            office: `${ulbName} · ವಾರ್ಡ್ UGD ಮತ್ತು ನೈರ್ಮಲ್ಯ ಕಚೇರಿ`,
            officerTitle: 'ಕಿರಿಯ ಅಭಿಯಂತರರು (JE - UGD) ಮತ್ತು ಆರೋಗ್ಯ ನಿರೀಕ್ಷಕರು',
          }
        : {
            office: `${ulbName} · Ward UGD & Sanitation Office`,
            officerTitle: 'Junior Engineer (JE - UGD) & Health Inspector',
          };
    }

    if (tier === 3) {
      return lang === 'kn'
        ? {
            office: 'ಜಿಲ್ಲಾ ಪಂಚಾಯತ್ SBM-G ಮತ್ತು RDWSD, ವಿಜಯಪುರ',
            officerTitle: 'ಮುಖ್ಯ ಕಾರ್ಯನಿರ್ವಾಹಕ ಅಧಿಕಾರಿ (ZP CEO) / EE (RDWSD)',
          }
        : {
            office: 'Zilla Panchayat SBM-G & RDWSD, Vijayapura',
            officerTitle: 'ZP CEO / Executive Engineer (RDWSD)',
          };
    }
    if (tier === 2) {
      return lang === 'kn'
        ? {
            office: `${talukName} ತಾಲೂಕು ಪಂಚಾಯತ್ · SBM-G ನೈರ್ಮಲ್ಯ`,
            officerTitle: 'ತಾಲೂಕು ಕಾರ್ಯನಿರ್ವಾಹಕ ಅಧಿಕಾರಿ (EO) / AEE',
          }
        : {
            office: `${talukName} Taluk Panchayat · SBM-G Sanitation`,
            officerTitle: 'Taluk Executive Officer (EO) / AEE',
          };
    }
    return lang === 'kn'
      ? {
          office: `${villageName} ಗ್ರಾಮ ಪಂಚಾಯತ್ · ನೈರ್ಮಲ್ಯ ವಿಭಾಗ`,
          officerTitle: 'ಪಂಚಾಯತ್ ಅಭಿವೃದ್ಧಿ ಅಧಿಕಾರಿ (PDO)',
        }
      : {
          office: `${villageName} Gram Panchayat · Sanitation Wing`,
          officerTitle: 'Panchayat Development Officer (PDO)',
        };
  }

  if (dept === 'ulb_water') {
    if (tier === 3) {
      return lang === 'kn'
        ? {
            office: `${ulbName} · KUWSDB ವಿಜಯಪುರ ವಿಭಾಗ`,
            officerTitle: 'ಕಾರ್ಯನಿರ್ವಾಹಕ ಅಭಿಯಂತರರು (EE - KUWSDB / VMC)',
          }
        : {
            office: `${ulbName} · KUWSDB Vijayapura Division`,
            officerTitle: 'Executive Engineer (EE - KUWSDB / VMC)',
          };
    }
    if (tier === 2) {
      return lang === 'kn'
        ? {
            office: `${ulbName} · ನಗರ ನೀರು ಸರಬರಾಜು ವಿಭಾಗ`,
            officerTitle: ulb?.type === 'CC' ? 'ಸಹಾಯಕ ಕಾರ್ಯನಿರ್ವಾಹಕ ಅಭಿಯಂತರರು (AEE)' : 'ಮುಖ್ಯಾಧಿಕಾರಿ (Chief Officer)',
          }
        : {
            office: `${ulbName} · Municipal Water Wing`,
            officerTitle: ulb?.type === 'CC' ? 'Assistant Executive Engineer (AEE)' : 'Chief Officer & Municipal Engineer',
          };
    }
    return lang === 'kn'
      ? {
          office: `${ulbName} · ವಾರ್ಡ್ ನೀರು ಸರಬರಾಜು ಕಚೇರಿ`,
          officerTitle: 'ವಾರ್ಡ್ ಕಿರಿಯ ಅಭಿಯಂತರರು (JE - ನೀರು ಸರಬರಾಜು)',
        }
      : {
          office: `${ulbName} · Ward Water Supply Office`,
          officerTitle: 'Ward Junior Engineer (JE - Water Supply)',
        };
  }

  // rdwsd_gp (Rural)
  if (tier === 3) {
    return lang === 'kn'
      ? {
          office: 'ಜಿಲ್ಲಾ ಪಂಚಾಯತ್ · RDWSD ವಿಜಯಪುರ ವಿಭಾಗ',
          officerTitle: 'ಕಾರ್ಯನಿರ್ವಾಹಕ ಅಭಿಯಂತರರು (EE, RDWSD) / ZP CEO',
        }
      : {
          office: 'Zilla Panchayat · RDWSD Vijayapura Division',
          officerTitle: 'Executive Engineer (EE, RDWSD) / ZP CEO',
        };
  }
  if (tier === 2) {
    return lang === 'kn'
      ? {
          office: `${talukName} ತಾಲೂಕು · RDWSD ಉಪ-ವಿಭಾಗ ಮತ್ತು ತಾ.ಪಂ.`,
          officerTitle: 'ಸಹಾಯಕ ಕಾರ್ಯನಿರ್ವಾಹಕ ಅಭಿಯಂತರರು (AEE) ಮತ್ತು EO',
        }
      : {
          office: `${talukName} Taluk · RDWSD Sub-Division & Taluk Panchayat`,
          officerTitle: 'RDWSD AEE & Taluk Panchayat EO',
        };
  }
  return lang === 'kn'
    ? {
        office: `${villageName} ಗ್ರಾಮ ಪಂಚಾಯತ್ (${talukName} ತಾಲೂಕು)`,
        officerTitle: 'ಪಂಚಾಯತ್ ಅಭಿವೃದ್ಧಿ ಅಧಿಕಾರಿ (PDO) ಮತ್ತು VWSC',
      }
    : {
        office: `${villageName} Gram Panchayat (${talukName} Taluk)`,
        officerTitle: 'Panchayat Development Officer (PDO) & VWSC',
      };
}
