import type { DepartmentId } from '../shared/departments';
import type { OfficerRole } from '../shared/types';

export interface OfficerRow {
  id: string;
  email: string;
  full_name: string;
  designation: string;
  role: OfficerRole;
  department: DepartmentId | null;
  taluk_id: string | null;
  ulb_id: string | null;
  active: boolean;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { officer: OfficerRow };
};
