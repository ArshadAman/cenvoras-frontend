import {
  TableCellsIcon,
  ArchiveBoxIcon,
  CodeBracketSquareIcon,
} from '@heroicons/react/24/outline';

export const MIGRATION_SOURCES = [
  {
    id: 'tally_xml',
    title: 'TallyPrime / ERP 9 XML',
    badge: 'Masters + Archive',
    description: 'Import ledgers, stock items, opening balances, and archive past vouchers from Master.xml or DayBook.xml.',
    acceptLabel: '.xml',
    accept: {
      'text/xml': ['.xml'],
      'application/xml': ['.xml'],
    },
    extensions: ['.xml'],
    hint: 'In TallyPrime: Gateway → Export → Masters / Day Book → XML format.',
    icon: CodeBracketSquareIcon,
  },
  {
    id: 'marg_excel',
    title: 'Marg Excel / CSV',
    badge: 'Visual Mapper',
    description: 'Upload Item, Ledger, or Batch exports with automatic detection and an interactive column mapper preview.',
    acceptLabel: '.xlsx, .csv',
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'text/csv': ['.csv'],
      'application/csv': ['.csv'],
    },
    extensions: ['.xlsx', '.csv'],
    hint: 'Supports native Marg headers (P_NAME, PACKING, RATE_A/B/C, MRP, BATCH_NO, EXP_DATE, DL 20B/21B).',
    icon: TableCellsIcon,
  },
  {
    id: 'marg_dbf',
    title: 'Marg FoxPro DBF Folder',
    badge: 'Direct ZIP',
    description: 'Compress your Marg DATA folder (.DBF files) and upload directly without manual Excel exports.',
    acceptLabel: '.zip',
    accept: {
      'application/zip': ['.zip'],
      'application/x-zip-compressed': ['.zip'],
    },
    extensions: ['.zip'],
    hint: 'Zip the company DATA directory containing ITEM.DBF, LEDGER.DBF, and BATCH.DBF.',
    icon: ArchiveBoxIcon,
  },
];
