/** Document types driven by the generic engine (list, form, view/print). */
import { rtReports } from './rtReport';
import { utReports } from './utReport';
import { mptReports, lptReports } from './mptLptReports';
import { worksheets, filmDCs } from './worksheetFilmDc';
import { invoices } from './invoice';

export const DOCS = { worksheets, rtReports, utReports, mptReports, lptReports, filmDCs, invoices };
