import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { hrApi } from '../../api/hr';
import { getWarehouses } from '../../api/inventory';
import { getUserProfile } from '../../api/users';
import { toast } from 'react-toastify';
import { XMarkIcon, PlusIcon } from '@heroicons/react/24/outline';
import SalaryBreakdownCalculator, { INDIAN_STATES } from '../../components/hr/SalaryBreakdownCalculator';
import { indianStates, getGSTStateCode } from '../../utils/indiaData';
import useEscKey from '../../hooks/useEscStack';
import { resolveCompanyWorkStateFromProfile } from '../../utils/companyState';
import { openHrDocument } from '../../utils/hrDocuments';
import DateInputField from '../../components/common/DateInputField';

function resolveCompanyWorkState(profileData) {
  return resolveCompanyWorkStateFromProfile(profileData, indianStates, getGSTStateCode);
}

const EMPTY_FORM = {
  full_name: '',
  personal_email: '',
  personal_phone: '',
  father_mother_name: '',
  address: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  date_of_birth: '',
  date_of_joining: '',
  gender: 'M',
  employment_type: 'full_time',
  contract_fee: '',
  work_state: '',
  pt_exempt_disability: false,
  pt_exempt_armed_forces: false,
  status: 'active',
  department_id: '',
  designation_id: '',
  branch_id: '',
  reporting_manager_id: '',
  pan_number: '',
  uan_number: '',
  pf_number: '',
  esi_number: '',
  bank_name: '',
  bank_account_number: '',
  bank_ifsc: '',
  account_holder_name: '',
  upi_id: '',
  tax_regime: 'new',
};

const isNaValue = (val) => String(val || '').replace(/[\s/.-]+/g, '').toUpperCase() === 'NA';
const normalizeNaOr = (val, transform = (v) => v) => (isNaValue(val) ? 'NA' : transform(val));

const NA_FIELD_WARNINGS = {
  pan_number: { label: 'PAN Number', message: 'NA entered — PAN will be missing for TDS / Form 16 filings.' },
  uan_number: { label: 'UAN', message: 'NA entered — UAN will be missing for EPF ECR filings.' },
  pf_number: { label: 'PF Account Number', message: 'NA entered — PF member ID will be missing for EPF records.' },
  esi_number: { label: 'ESI IP Number', message: 'NA entered — ESI IP number will be missing for ESIC filings.' },
  account_holder_name: { label: 'Account Holder Name', message: 'NA entered — Account holder name missing for bank payouts.' },
  bank_name: { label: 'Bank Name', message: 'NA entered — Bank name missing for bank payouts.' },
  bank_account_number: { label: 'Bank Account Number', message: 'NA entered — Bank account number missing for payouts.' },
  bank_ifsc: { label: 'IFSC Code', message: 'NA entered — IFSC code missing for NEFT/IMPS payouts.' },
};

export default function EmployeeFormModal({ isOpen, onClose, employee, onSuccess, initialTab = 'personal' }) {
  useEscKey(onClose, isOpen, 10);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [branches, setBranches] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [activeTab, setActiveTab] = useState(initialTab || 'personal');
  const [loading, setLoading] = useState(false);
  const [saveSucceeded, setSaveSucceeded] = useState(false);
  const [calcBusy, setCalcBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [naConfirmFields, setNaConfirmFields] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [salaryConfig, setSalaryConfig] = useState(null);
  const [salaryEdited, setSalaryEdited] = useState(false);
  const [calculatorKey, setCalculatorKey] = useState(0);
  const formSessionRef = useRef(0);
  const modalContainerRef = useRef(null);
  /** Prevents profile/companyWorkState reload from wiping CTC / Basic-HRA edits mid-session */
  const hydratedForRef = useRef(null);

  const { data: profileData } = useQuery({
    queryKey: ['profile'],
    queryFn: getUserProfile,
    enabled: isOpen,
    staleTime: 60_000,
  });
  const companyWorkState = useMemo(
    () => resolveCompanyWorkState(profileData),
    [profileData]
  );

  // KYC Document file states
  const [aadhaarFile, setAadhaarFile] = useState(null);
  const [panFile, setPanFile] = useState(null);
  const [marksheetFile, setMarksheetFile] = useState(null);

  // Quick Add Department Modal state
  const [showAddDept, setShowAddDept] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [addingDept, setAddingDept] = useState(false);

  // Quick Add Designation Modal state
  const [showAddDesig, setShowAddDesig] = useState(false);
  const [newDesigName, setNewDesigName] = useState('');
  const [addingDesig, setAddingDesig] = useState(false);

  // Memoize raw employee salary baseline strictly on employee.id so calculator live output
  // (salaryConfig) never feeds back into initial props to cause an infinite re-render loop.
  const initialSalaryProps = useMemo(() => {
    return {
      components: employee?.salary_details?.earnings || employee?.salary_details?.components || null,
      basicPct: employee?.salary_details?.basic_pct != null
        ? Number(employee.salary_details.basic_pct)
        : null,
      hraPct: employee?.salary_details?.hra_pct != null
        ? Number(employee.salary_details.hra_pct)
        : null,
      monthlyCtc: Number(employee?.current_ctc || employee?.salary_details?.monthly_ctc || 50000),
    };
  }, [employee?.id]);

  useEffect(() => {
    if (!isOpen) {
      hydratedForRef.current = null;
      setActiveTab(initialTab || 'personal');
      setSalaryConfig(null);
      setSalaryEdited(false);
      setFieldErrors({});
      setNaConfirmFields(null);
      setErrorMessage('');
      setSaveSucceeded(false);
      setFormData({ ...EMPTY_FORM, work_state: companyWorkState });
      return;
    }

    const hydrateKey = employee?.id || 'new';
    // Re-hydrate only when opening or switching employee — NOT when companyWorkState
    // arrives from profile (that was wiping CTC / Basic-HRA edits and salaryEdited).
    if (hydratedForRef.current === hydrateKey) {
      return;
    }
    hydratedForRef.current = hydrateKey;
    formSessionRef.current += 1;
    setActiveTab(initialTab || 'personal');
    setSalaryEdited(false);
    setFieldErrors({});
    setErrorMessage('');
    setSaveSucceeded(false);
    setCalculatorKey((k) => k + 1);
    fetchDropdowns();
    setAadhaarFile(null);
    setPanFile(null);
    setMarksheetFile(null);

    if (employee) {
      setFormData({
        full_name: employee.full_name || '',
        personal_email: employee.personal_email || '',
        personal_phone: employee.personal_phone || '',
        father_mother_name: employee.father_mother_name || '',
        address: employee.address || '',
        emergency_contact_name: employee.emergency_contact_name || '',
        emergency_contact_phone: employee.emergency_contact_phone || '',
        date_of_birth: employee.date_of_birth || '',
        date_of_joining: employee.date_of_joining || '',
        gender: employee.gender || 'M',
        employment_type: employee.employment_type || 'full_time',
        contract_fee: employee.contract_fee || '',
        work_state: employee.work_state || employee.work_state_resolved || employee.salary_details?.work_state_resolved || companyWorkState,
        pt_exempt_disability: !!employee.pt_exempt_disability,
        pt_exempt_armed_forces: !!employee.pt_exempt_armed_forces,
        status: employee.status || 'active',
        department_id: employee.department || '',
        designation_id: employee.designation || '',
        branch_id: employee.branch || '',
        reporting_manager_id: employee.reporting_manager || '',
        pan_number: employee.pan_number || '',
        uan_number: employee.uan_number || '',
        pf_number: employee.pf_number || employee.pf_member_id || '',
        esi_number: employee.esi_number || '',
        bank_name: employee.bank_name || '',
        bank_account_number: employee.bank_account_number || '',
        bank_ifsc: employee.bank_ifsc || '',
        account_holder_name: employee.account_holder_name || '',
        upi_id: employee.upi_id || '',
        tax_regime: employee.tax_regime || 'new',
      });
      const currentCtc = Number(employee.current_ctc || employee.salary_details?.monthly_ctc || 0);
      const existingComponents = employee.salary_details?.earnings || employee.salary_details?.components || {};
      if (currentCtc > 0 || employee.salary_details) {
        setSalaryConfig({
          monthly_ctc: currentCtc > 0 ? currentCtc : Number(employee.salary_details?.monthly_ctc || 50000),
          tax_regime: employee.tax_regime || 'new',
          work_state: employee.work_state || employee.work_state_resolved || employee.salary_details?.work_state_resolved || companyWorkState,
        pt_exempt_disability: !!employee.pt_exempt_disability,
        pt_exempt_armed_forces: !!employee.pt_exempt_armed_forces,
          components: existingComponents,
          basic_pct: employee.salary_details?.basic_pct != null
            ? Number(employee.salary_details.basic_pct)
            : undefined,
          hra_pct: employee.salary_details?.hra_pct != null
            ? Number(employee.salary_details.hra_pct)
            : undefined,
        });
      } else {
        setSalaryConfig(null);
      }
    } else {
      setFormData({ ...EMPTY_FORM, work_state: companyWorkState });
      setSalaryConfig(null);
    }
  }, [isOpen, employee, companyWorkState, initialTab]);

  // Fill work_state for new employees once company profile loads (without resetting the form)
  useEffect(() => {
    if (!isOpen || employee) return;
    if (!companyWorkState) return;
    setFormData((prev) => (prev.work_state ? prev : { ...prev, work_state: companyWorkState }));
  }, [isOpen, employee, companyWorkState, initialTab]);

  const fetchDropdowns = async () => {
    try {
      const [deptRes, desigRes, empRes] = await Promise.all([
        hrApi.getDepartments(),
        hrApi.getDesignations(),
        hrApi.getEmployees({ limit: 100 }),
      ]);
      setDepartments(deptRes.data?.results || deptRes.data || []);
      setDesignations(desigRes.data?.results || desigRes.data || []);
      setAllEmployees(empRes.data?.results || empRes.data || []);

      try {
        const whRes = await getWarehouses();
        setBranches(whRes?.results || whRes || []);
      } catch (e) {
        console.warn('Could not fetch warehouses for branch selection', e);
      }
    } catch (err) {
      toast.error('Failed to load form options');
    }
  };

  const handleQuickAddDepartment = async (e) => {
    e.preventDefault();
    if (!newDeptName.trim()) return;
    setAddingDept(true);
    try {
      const res = await hrApi.createDepartment({ name: newDeptName.trim() });
      const created = res.data;
      setDepartments((prev) => [...prev, created]);
      setSaveSucceeded(false);
      setFormData((prev) => ({ ...prev, department_id: created.id }));
      toast.success(`Department "${created.name}" created`);
      setNewDeptName('');
      setShowAddDept(false);
    } catch (err) {
      toast.error(err.response?.data?.name?.[0] || err.response?.data?.detail || 'Failed to create department');
    } finally {
      setAddingDept(false);
    }
  };

  const handleQuickAddDesignation = async (e) => {
    e.preventDefault();
    if (!newDesigName.trim()) return;
    setAddingDesig(true);
    try {
      const res = await hrApi.createDesignation({ name: newDesigName.trim() });
      const created = res.data;
      setDesignations((prev) => [...prev, created]);
      setSaveSucceeded(false);
      setFormData((prev) => ({ ...prev, designation_id: created.id }));
      toast.success(`Designation "${created.name}" created`);
      setNewDesigName('');
      setShowAddDesig(false);
    } catch (err) {
      toast.error(err.response?.data?.name?.[0] || err.response?.data?.detail || 'Failed to create designation');
    } finally {
      setAddingDesig(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSaveSucceeded(false);
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (naConfirmFields) setNaConfirmFields(null);
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const handleSubmit = async (e, skipNaConfirm = false) => {
    if (e) {
      e.preventDefault();
      const form = e.currentTarget instanceof HTMLFormElement
        ? e.currentTarget
        : e.currentTarget.form;
      if (form && !form.reportValidity()) return;
    }
    if (calcBusy) return;  // safety net: the breakdown is still updating
    setErrorMessage('');
    setFieldErrors({});

    // 1. Mandatory phone number check (10 to 11 digits, e.g. 9876543210 or 09876543210)
    const rawPhone = (formData.personal_phone || '').trim();
    const cleanPhone = rawPhone.replace(/[\s\-+]/g, '');
    if (!cleanPhone || cleanPhone.length < 10 || cleanPhone.length > 15 || !/^\d+$/.test(cleanPhone)) {
      toast.error('Please enter a valid phone number (10 to 11 digits, e.g., 9876543210 or 09876543210).');
      setActiveTab('personal');
      return;
    }

    // 2. Age must be at least 13 years
    if (formData.date_of_birth) {
      const dob = new Date(formData.date_of_birth);
      const today = new Date();
      let age = today.getFullYear() - dob.getFullYear();
      const monthDiff = today.getMonth() - dob.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--;
      }
      if (age < 13) {
        toast.error('Employee must be at least 13 years old.');
        setActiveTab('personal');
        return;
      }
    } else {
      toast.error('Date of birth is mandatory.');
      setActiveTab('personal');
      return;
    }

    // Client-side future DOJ check (Issue 7)
    if (formData.date_of_joining) {
      const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
      if (formData.date_of_joining > todayStr) {
        setActiveTab('employment');
        setFieldErrors({ date_of_joining: 'Date of joining cannot be in the future.' });
        setErrorMessage('Date of joining cannot be in the future.');
        toast.error('Date of joining cannot be in the future.');
        return;
      }
    }

    // 3. Department & Designation mandatory check
    if (!formData.department_id) {
      toast.error('Please select or add a Department.');
      setActiveTab('employment');
      return;
    }
    if (!formData.designation_id) {
      toast.error('Please select or add a Designation.');
      setActiveTab('employment');
      return;
    }

    // Client-side PAN check (Issue 5) — allow NA / N/A with warning
    if (formData.pan_number && formData.pan_number.trim() && !isNaValue(formData.pan_number)) {
      const cleanPan = formData.pan_number.trim().toUpperCase();
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
      if (!panRegex.test(cleanPan)) {
        setActiveTab('statutory');
        setFieldErrors({ pan_number: 'Enter a valid PAN (5 letters, 4 digits, 1 letter, e.g. ABCPE1234F).' });
        setErrorMessage('Invalid PAN: Please enter a valid 10-character PAN.');
        toast.error('Enter a valid PAN (5 letters, 4 digits, 1 letter, e.g. ABCPE1234F).');
        return;
      }
      if (cleanPan[3] !== 'P') {
        setActiveTab('statutory');
        setFieldErrors({ pan_number: "An employee's PAN must be an individual PAN (4th character 'P')." });
        setErrorMessage("Invalid PAN: 4th character must be 'P' for individual employee.");
        toast.error("An employee's PAN must be an individual PAN (4th character 'P').");
        return;
      }
    }

    // 4. Mandatory bank details check
    if (
      !formData.account_holder_name?.trim() ||
      !formData.bank_name?.trim() ||
      !formData.bank_account_number?.trim() ||
      !formData.bank_ifsc?.trim()
    ) {
      toast.error('Please fill in all mandatory bank details (Account Holder, Bank Name, Account Number, IFSC).');
      setActiveTab('bank');
      return;
    }

    // 5. Contract Remuneration check
    const isContract = formData.employment_type === 'contract';
    if (isContract && (!formData.contract_fee || Number(formData.contract_fee) <= 0)) {
      toast.error('Please specify the agreed monthly contract fee for this contract personnel.');
      setActiveTab('compensation');
      return;
    }

    // Allowances exceeding CTC check (Issue 6)
    if (!isContract && salaryConfig?.exceedsCtc) {
      setActiveTab('compensation');
      const excess = salaryConfig.excessAmount || 0;
      setErrorMessage(`Total fixed earnings and allowances exceed monthly CTC by ₹${excess.toLocaleString('en-IN')}. Fixed earnings cannot exceed monthly CTC.`);
      toast.error(`Total fixed earnings and allowances exceed monthly CTC by ₹${excess.toLocaleString('en-IN')}.`);
      return;
    }

    // Confirmation warning before saving if any statutory/bank field is set to NA
    if (!skipNaConfirm) {
      const flagged = Object.entries(NA_FIELD_WARNINGS)
        .filter(([key]) => isNaValue(formData[key]))
        .map(([, meta]) => meta.label);
      if (flagged.length > 0) {
        setNaConfirmFields(flagged);
        return;
      }
    }
    setNaConfirmFields(null);

    setLoading(true);
    try {
      const payload = {
        full_name: formData.full_name,
        date_of_birth: formData.date_of_birth,
        date_of_joining: formData.date_of_joining,
        gender: formData.gender,
        employment_type: formData.employment_type,
        contract_fee: isContract && formData.contract_fee ? parseFloat(formData.contract_fee) : null,
        work_state: formData.work_state,
        pt_exempt_disability: !!formData.pt_exempt_disability,
        pt_exempt_armed_forces: !!formData.pt_exempt_armed_forces,
        status: formData.status,
        department: formData.department_id || null,
        designation: formData.designation_id || null,
        branch: formData.branch_id || null,
        reporting_manager: formData.reporting_manager_id || null,
        father_mother_name: formData.father_mother_name,
        address: formData.address,
        emergency_contact_name: formData.emergency_contact_name,
        emergency_contact_phone: formData.emergency_contact_phone,
        pan_number: formData.pan_number ? normalizeNaOr(formData.pan_number, (v) => v.toUpperCase()) : '',
        uan_number: normalizeNaOr(formData.uan_number),
        pf_number: normalizeNaOr(formData.pf_number),
        esi_number: normalizeNaOr(formData.esi_number),
        bank_name: normalizeNaOr(formData.bank_name),
        bank_account_number: normalizeNaOr(formData.bank_account_number),
        bank_ifsc: formData.bank_ifsc ? normalizeNaOr(formData.bank_ifsc, (v) => v.toUpperCase()) : '',
        account_holder_name: normalizeNaOr(formData.account_holder_name),
        upi_id: formData.upi_id?.trim() || null,
        tax_regime: !isContract ? (salaryConfig?.tax_regime || formData.tax_regime || 'new') : 'new',
      };

      if (formData.personal_email) payload.personal_email = formData.personal_email;
      if (formData.personal_phone) payload.personal_phone = formData.personal_phone;

      // Edit: always persist compensation when we have a CTC snapshot (Revise Salary
      // is not required). Create: always send standard or configured compensation from DOJ.
      const ctcNum = Number(salaryConfig?.monthly_ctc || 50000);
      const shouldPersistSalary = !isContract && (salaryConfig || !employee || salaryEdited);
      if (shouldPersistSalary) {
        payload.salary = {
          monthly_ctc: ctcNum,
          components: salaryConfig?.components || {},
          basic_pct: salaryConfig?.basic_pct ?? 50,
          hra_pct: salaryConfig?.hra_pct ?? 50,
          ...(Array.isArray(salaryConfig?.pf_wage_components) ? { pf_wage_components: salaryConfig.pf_wage_components } : {}),
        };
        // Always pass effective_from from date_of_joining so updates move the salary start date (High 4)
        if (formData.date_of_joining) {
          payload.salary.effective_from = formData.date_of_joining;
        }
      }

      if (!isContract && (salaryEdited || !!employee) && salaryConfig?.tax_declaration) {
        payload.tax_declaration = salaryConfig.tax_declaration;
      }

      let savedEmp = null;
      if (employee) {
        const res = await hrApi.updateEmployee(employee.id, payload);
        savedEmp = res.data;
        setSaveSucceeded(true);
        toast.success('Employee updated successfully');
      } else {
        const res = await hrApi.createEmployee(payload);
        savedEmp = res.data;
        toast.success('Employee added successfully');
      }

      // Handle KYC document uploads securely in tenant-isolated partition
      const targetEmpId = employee ? employee.id : savedEmp?.id;
      if (targetEmpId) {
        const docUploads = [];
        if (aadhaarFile) {
          const fd = new FormData();
          fd.append('file', aadhaarFile);
          fd.append('document_type', 'aadhaar');
          fd.append('title', 'Aadhaar Card (KYC)');
          fd.append('employee', targetEmpId);
          docUploads.push(hrApi.createDocument(fd).catch(err => console.warn('Aadhaar upload failed', err)));
        }
        if (panFile) {
          const fd = new FormData();
          fd.append('file', panFile);
          fd.append('document_type', 'pan');
          fd.append('title', 'PAN Card (KYC)');
          fd.append('employee', targetEmpId);
          docUploads.push(hrApi.createDocument(fd).catch(err => console.warn('PAN upload failed', err)));
        }
        if (marksheetFile) {
          const fd = new FormData();
          fd.append('file', marksheetFile);
          fd.append('document_type', 'marksheet_10th');
          fd.append('title', '10th Marksheet / Education Certificate (KYC)');
          fd.append('employee', targetEmpId);
          docUploads.push(hrApi.createDocument(fd).catch(err => console.warn('Marksheet upload failed', err)));
        }
        if (docUploads.length > 0) {
          await Promise.allSettled(docUploads);
        }
      }

      onSuccess();
      if (!employee) onClose();
    } catch (err) {
      const errors = err.response?.data;
      if (errors && typeof errors === 'object') {
        const fieldErrorMap = {};
        let topMsg = '';
        Object.entries(errors).forEach(([field, msgs]) => {
          const m = Array.isArray(msgs) ? msgs[0] : (typeof msgs === 'object' ? JSON.stringify(msgs) : String(msgs));
          fieldErrorMap[field] = m;
          if (!topMsg) topMsg = `${field}: ${m}`;
        });
        setFieldErrors(fieldErrorMap);
        setErrorMessage(topMsg || 'Failed to save employee. Please check the highlighted fields.');
        modalContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

        const tabFieldMap = {
          personal: ['personal_email', 'personal_phone', 'full_name', 'date_of_birth', 'gender', 'marital_status', 'father_name', 'emergency_contact_name', 'emergency_contact_phone'],
          employment: ['date_of_joining', 'employment_type', 'department_id', 'designation_id', 'status', 'work_state', 'branch_id'],
          statutory: ['pan_number', 'pan', 'uan_number', 'uan', 'pf_number', 'pf_member_id', 'esi_number', 'esi_ip_number'],
          bank: ['account_holder_name', 'bank_name', 'bank_account_number', 'bank_ifsc'],
          kyc: ['aadhaar_number', 'passport_number'],
          compensation: ['salary', 'contract_fee', 'monthly_ctc', 'salary_structure_id'],
        };

        const errorKeys = Object.keys(fieldErrorMap);
        const firstFailingTab = Object.entries(tabFieldMap).find(([, fields]) =>
          errorKeys.some((k) => fields.includes(k))
        )?.[0];
        if (firstFailingTab) {
          setActiveTab(firstFailingTab);
        }
        toast.error(topMsg || 'Validation error');
      } else {
        const msg = err.response?.data?.message || err.response?.data?.detail || 'Failed to save employee';
        setErrorMessage(msg);
        modalContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const maxDobDate = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 13);
    // IST calendar day (avoid UTC toISOString rollover)
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  })();

  const inputCls = 'w-full px-4 py-2 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] text-sm';
  const labelCls = 'block text-sm font-medium text-[var(--text-secondary)] mb-1';

  return createPortal(
    <div ref={modalContainerRef} className="fixed inset-0 z-[100] flex items-start justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-4xl shadow-2xl my-8">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-subtle)] sticky top-0 bg-[var(--bg-surface)] z-10 rounded-t-2xl">
          <h2 className="text-xl font-semibold text-[var(--text-primary)]">
            {employee ? `Edit Employee (${employee.employee_code})` : 'Add New Employee'}
          </h2>
          <button type="button" onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition">
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 px-5 pt-3 gap-2 overflow-x-auto">
          {[
            { id: 'personal', label: 'Personal & Family', fields: ['personal_email', 'personal_phone', 'full_name', 'date_of_birth', 'gender', 'marital_status', 'father_name', 'emergency_contact_name', 'emergency_contact_phone'] },
            { id: 'employment', label: 'Employment & Branch', fields: ['date_of_joining', 'employment_type', 'department_id', 'designation_id', 'status', 'work_state', 'branch_id'] },
            { id: 'statutory', label: 'Statutory (PF/ESI/PAN)', fields: ['pan_number', 'pan', 'uan_number', 'uan', 'pf_number', 'pf_member_id', 'esi_number', 'esi_ip_number'] },
            { id: 'bank', label: 'Bank Details', fields: ['account_holder_name', 'bank_name', 'bank_account_number', 'bank_ifsc'] },
            { id: 'kyc', label: 'KYC & Verification', fields: ['aadhaar_number', 'passport_number'] },
            {
              id: 'compensation',
              label: formData.employment_type === 'contract' ? 'Contract Fee' : 'Compensation & Tax',
              fields: ['salary', 'contract_fee', 'monthly_ctc', 'salary_structure_id'],
            },
          ].map(tab => {
            const tabErrCount = tab.fields.filter((f) => Boolean(fieldErrors[f])).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 px-3 text-sm font-medium border-b-2 transition-colors duration-150 whitespace-nowrap inline-flex items-center gap-1.5 ${
                  activeTab === tab.id
                    ? 'border-[var(--accent-primary)] text-[var(--accent-primary)] font-semibold'
                    : tabErrCount > 0
                      ? 'border-transparent text-[var(--status-danger)] hover:text-[var(--status-danger)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{tab.label}</span>
                {tabErrCount > 0 && (
                  <span
                    className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold bg-[var(--status-danger-fill)] text-[var(--status-danger-on-fill)] font-mono"
                    aria-label={`${tabErrCount} validation ${tabErrCount === 1 ? 'error' : 'errors'}`}
                  >
                    {tabErrCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <form onSubmit={(event) => event.preventDefault()} className="p-6 space-y-4">
          {errorMessage && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-3 text-red-400">
              <div className="flex-1">
                <p className="text-sm font-semibold text-red-300">Action Required</p>
                <p className="text-xs text-red-200 mt-1 whitespace-pre-line">{errorMessage}</p>
              </div>
              <button type="button" onClick={() => setErrorMessage('')} className="text-red-400 hover:text-red-200">
                <XMarkIcon className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB 1: PERSONAL */}
          {activeTab === 'personal' && (
            <div className="space-y-4">
              <div>
                <label className={labelCls}>Full Name *</label>
                <input required type="text" name="full_name" value={formData.full_name} onChange={handleChange} className={inputCls} placeholder="e.g. John Doe" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Personal Email</label>
                  <input
                    type="email"
                    name="personal_email"
                    value={formData.personal_email}
                    onChange={handleChange}
                    className={`${inputCls} ${fieldErrors.personal_email ? '!border-red-500 !ring-1 !ring-red-500/50' : ''}`}
                    placeholder="john@example.com"
                  />
                  {fieldErrors.personal_email && (
                    <p className="text-xs text-red-400 mt-1">{fieldErrors.personal_email}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>Personal Phone *</label>
                  <input
                    required
                    type="tel"
                    name="personal_phone"
                    value={formData.personal_phone}
                    onChange={handleChange}
                    className={inputCls}
                    placeholder="e.g. 9876543210 or 09876543210 (10–11 digits)"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Father's / Mother's Name</label>
                  <input type="text" name="father_mother_name" value={formData.father_mother_name} onChange={handleChange} className={inputCls} />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={labelCls + ' mb-0'}>Date of Birth *</label>
                    <span className="text-xs text-[var(--text-muted)] font-medium">At least 13 yrs old</span>
                  </div>
                  <DateInputField required name="date_of_birth" max={maxDobDate} value={formData.date_of_birth} onChange={handleChange} />
                </div>
              </div>

              <div>
                <label className={labelCls}>Residential Address</label>
                <textarea rows={2} name="address" value={formData.address} onChange={handleChange} className={inputCls + ' resize-none'} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Emergency Contact Name</label>
                  <input type="text" name="emergency_contact_name" value={formData.emergency_contact_name} onChange={handleChange} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Emergency Contact Phone</label>
                  <input type="text" name="emergency_contact_phone" value={formData.emergency_contact_phone} onChange={handleChange} className={inputCls} />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EMPLOYMENT */}
          {activeTab === 'employment' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Date of Joining *</label>
                  <DateInputField
                    required
                    name="date_of_joining"
                    value={formData.date_of_joining}
                    onChange={handleChange}
                    max={new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())}
                  />
                  {fieldErrors.date_of_joining && (
                    <p className="text-xs text-red-400 mt-1">{fieldErrors.date_of_joining}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>Gender *</label>
                  <select required name="gender" value={formData.gender} onChange={handleChange} className={inputCls}>
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="O">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Employment Type *</label>
                  <select required name="employment_type" value={formData.employment_type} onChange={handleChange} className={inputCls}>
                    <option value="full_time">Full-Time</option>
                    <option value="part_time">Part-Time</option>
                    <option value="contract">Contract</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Status</label>
                  <select name="status" value={formData.status} onChange={handleChange} className={inputCls}>
                    <option value="active">Active</option>
                    <option value="on_leave">On Leave</option>
                    <option value="resigned">Resigned</option>
                    <option value="terminated">Terminated</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={labelCls + ' mb-0'}>Department *</label>
                    <button
                      type="button"
                      onClick={() => setShowAddDept(true)}
                      className="text-xs text-[var(--accent-primary)] hover:underline font-semibold inline-flex items-center gap-1 transition"
                    >
                      <PlusIcon className="w-3.5 h-3.5" />
                      Add New
                    </button>
                  </div>
                  <select required name="department_id" value={formData.department_id} onChange={handleChange} className={inputCls}>
                    <option value="">Select Department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={labelCls + ' mb-0'}>Designation *</label>
                    <button
                      type="button"
                      onClick={() => setShowAddDesig(true)}
                      className="text-xs text-[var(--accent-primary)] hover:underline font-semibold inline-flex items-center gap-1 transition"
                    >
                      <PlusIcon className="w-3.5 h-3.5" />
                      Add New
                    </button>
                  </div>
                  <select required name="designation_id" value={formData.designation_id} onChange={handleChange} className={inputCls}>
                    <option value="">Select Designation</option>
                    {designations.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Branch / Warehouse</label>
                  <select name="branch_id" value={formData.branch_id} onChange={handleChange} className={inputCls}>
                    <option value="">Head Office (Default)</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Reporting Manager</label>
                  <select name="reporting_manager_id" value={formData.reporting_manager_id} onChange={handleChange} className={inputCls}>
                    <option value="">None (Top Level)</option>
                    {allEmployees
                      .filter(e => !employee || e.id !== employee.id)
                      .map((e) => (
                        <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className={labelCls}>Work State *</label>
                <select name="work_state" value={INDIAN_STATES.find((st) => st.toLowerCase() === String(formData.work_state || '').trim().toLowerCase()) || formData.work_state || ''} onChange={handleChange} className={inputCls}>
                  <option value="">{companyWorkState ? `Default: ${companyWorkState} (company state)` : 'Defaults to company state'}</option>
                  {formData.work_state && !INDIAN_STATES.some((st) => st.toLowerCase() === String(formData.work_state).toLowerCase()) && (
                    <option value={formData.work_state} disabled>{formData.work_state} (invalid: choose a state)</option>
                  )}
                  {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
            </div>
          )}

          {/* TAB 3: STATUTORY */}
          {activeTab === 'statutory' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-6 text-sm text-[var(--text-secondary)]">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={!!formData.pt_exempt_disability}
                    onChange={(e) => {
                      setSaveSucceeded(false);
                      setFormData((p) => ({ ...p, pt_exempt_disability: e.target.checked }));
                    }} />
                  PT exempt: 40%+ disability
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={!!formData.pt_exempt_armed_forces}
                    onChange={(e) => {
                      setSaveSucceeded(false);
                      setFormData((p) => ({ ...p, pt_exempt_armed_forces: e.target.checked }));
                    }} />
                  PT exempt: armed forces
                </label>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>PAN Number</label>
                  <input
                    type="text"
                    name="pan_number"
                    value={formData.pan_number}
                    onChange={handleChange}
                    className={`${inputCls} ${fieldErrors.pan_number || fieldErrors.pan ? '!border-red-500 !ring-1 !ring-red-500/50' : isNaValue(formData.pan_number) ? '!border-amber-500/70 !ring-1 !ring-amber-500/30' : ''}`}
                    placeholder="ABCPE1234F or NA"
                    maxLength={10}
                  />
                  {(fieldErrors.pan_number || fieldErrors.pan) ? (
                    <p className="text-xs text-red-400 mt-1">{fieldErrors.pan_number || fieldErrors.pan}</p>
                  ) : isNaValue(formData.pan_number) && (
                    <p className="text-xs text-amber-400 mt-1">⚠ {NA_FIELD_WARNINGS.pan_number.message}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>UAN (Universal Account No.)</label>
                  <input
                    type="text"
                    name="uan_number"
                    value={formData.uan_number}
                    onChange={handleChange}
                    className={`${inputCls} ${fieldErrors.uan_number || fieldErrors.uan ? '!border-red-500 !ring-1 !ring-red-500/50' : isNaValue(formData.uan_number) ? '!border-amber-500/70 !ring-1 !ring-amber-500/30' : ''}`}
                    placeholder="12 digits or NA"
                    maxLength={12}
                  />
                  {(fieldErrors.uan_number || fieldErrors.uan) ? (
                    <p className="text-xs text-red-400 mt-1">{fieldErrors.uan_number || fieldErrors.uan}</p>
                  ) : isNaValue(formData.uan_number) && (
                    <p className="text-xs text-amber-400 mt-1">⚠ {NA_FIELD_WARNINGS.uan_number.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>PF Account Number</label>
                  <input
                    type="text"
                    name="pf_number"
                    value={formData.pf_number}
                    onChange={handleChange}
                    className={`${inputCls} ${fieldErrors.pf_number || fieldErrors.pf_member_id ? '!border-red-500 !ring-1 !ring-red-500/50' : isNaValue(formData.pf_number) ? '!border-amber-500/70 !ring-1 !ring-amber-500/30' : ''}`}
                    placeholder="e.g. MH/BAN/0012345/000/0001234 or NA"
                  />
                  {(fieldErrors.pf_number || fieldErrors.pf_member_id) ? (
                    <p className="text-xs text-red-400 mt-1">{fieldErrors.pf_number || fieldErrors.pf_member_id}</p>
                  ) : isNaValue(formData.pf_number) && (
                    <p className="text-xs text-amber-400 mt-1">⚠ {NA_FIELD_WARNINGS.pf_number.message}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>ESI IP Number</label>
                  <input
                    type="text"
                    name="esi_number"
                    value={formData.esi_number}
                    onChange={handleChange}
                    className={`${inputCls} ${fieldErrors.esi_number || fieldErrors.esi_ip_number ? '!border-red-500 !ring-1 !ring-red-500/50' : isNaValue(formData.esi_number) ? '!border-amber-500/70 !ring-1 !ring-amber-500/30' : ''}`}
                    placeholder="10-digit ESI IP number or NA"
                    maxLength={10}
                  />
                  {(fieldErrors.esi_number || fieldErrors.esi_ip_number) ? (
                    <p className="text-xs text-red-400 mt-1">{fieldErrors.esi_number || fieldErrors.esi_ip_number}</p>
                  ) : isNaValue(formData.esi_number) && (
                    <p className="text-xs text-amber-400 mt-1">⚠ {NA_FIELD_WARNINGS.esi_number.message}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: BANK DETAILS */}
          {activeTab === 'bank' && (
            <div className="space-y-4">
              <div>
                <label className={labelCls}>Account Holder Name *</label>
                <input
                  required
                  type="text"
                  name="account_holder_name"
                  value={formData.account_holder_name}
                  onChange={handleChange}
                  className={`${inputCls} ${fieldErrors.account_holder_name ? '!border-red-500 !ring-1 !ring-red-500/50' : isNaValue(formData.account_holder_name) ? '!border-amber-500/70 !ring-1 !ring-amber-500/30' : ''}`}
                  placeholder="As per bank records (or NA)"
                />
                {fieldErrors.account_holder_name ? (
                  <p className="text-xs text-red-400 mt-1">{fieldErrors.account_holder_name}</p>
                ) : isNaValue(formData.account_holder_name) && (
                  <p className="text-xs text-amber-400 mt-1">⚠ {NA_FIELD_WARNINGS.account_holder_name.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Bank Name *</label>
                  <input
                    required
                    type="text"
                    name="bank_name"
                    value={formData.bank_name}
                    onChange={handleChange}
                    className={`${inputCls} ${fieldErrors.bank_name ? '!border-red-500 !ring-1 !ring-red-500/50' : isNaValue(formData.bank_name) ? '!border-amber-500/70 !ring-1 !ring-amber-500/30' : ''}`}
                    placeholder="e.g. HDFC Bank (or NA)"
                  />
                  {fieldErrors.bank_name ? (
                    <p className="text-xs text-red-400 mt-1">{fieldErrors.bank_name}</p>
                  ) : isNaValue(formData.bank_name) && (
                    <p className="text-xs text-amber-400 mt-1">⚠ {NA_FIELD_WARNINGS.bank_name.message}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>Bank Account Number *</label>
                  <input
                    required
                    type="text"
                    name="bank_account_number"
                    value={formData.bank_account_number}
                    onChange={handleChange}
                    className={`${inputCls} ${fieldErrors.bank_account_number ? '!border-red-500 !ring-1 !ring-red-500/50' : isNaValue(formData.bank_account_number) ? '!border-amber-500/70 !ring-1 !ring-amber-500/30' : ''}`}
                    placeholder="Account Number (or NA)"
                  />
                  {fieldErrors.bank_account_number ? (
                    <p className="text-xs text-red-400 mt-1">{fieldErrors.bank_account_number}</p>
                  ) : isNaValue(formData.bank_account_number) && (
                    <p className="text-xs text-amber-400 mt-1">⚠ {NA_FIELD_WARNINGS.bank_account_number.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>IFSC Code *</label>
                  <input
                    required
                    type="text"
                    name="bank_ifsc"
                    value={formData.bank_ifsc}
                    onChange={handleChange}
                    className={`${inputCls} ${fieldErrors.bank_ifsc ? '!border-red-500 !ring-1 !ring-red-500/50' : isNaValue(formData.bank_ifsc) ? '!border-amber-500/70 !ring-1 !ring-amber-500/30' : ''}`}
                    placeholder="e.g. HDFC0001234 or NA"
                    maxLength={11}
                  />
                  {fieldErrors.bank_ifsc ? (
                    <p className="text-xs text-red-400 mt-1">{fieldErrors.bank_ifsc}</p>
                  ) : isNaValue(formData.bank_ifsc) && (
                    <p className="text-xs text-amber-400 mt-1">⚠ {NA_FIELD_WARNINGS.bank_ifsc.message}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>UPI ID / VPA (Optional)</label>
                  <input type="text" name="upi_id" value={formData.upi_id} onChange={handleChange} className={inputCls} placeholder="e.g. employee@okhdfcbank" />
                </div>
              </div>
            </div>
          )}

          {/* TAB KYC: KYC & VERIFICATION DOCUMENTS */}
          {activeTab === 'kyc' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 text-[var(--accent-primary)] text-xs flex items-start gap-2.5">
                <span className="text-base shrink-0">🛡️</span>
                <p className="leading-relaxed">
                  <strong className="text-[var(--text-primary)]">DPDPA 2023 & Aadhaar Act Compliant Partition:</strong> Identity and educational credentials are encrypted at rest and stored in a private tenant partition. Files are never stored on public servers or shared folders.
                </p>
              </div>

              {/* Aadhaar Card */}
              <div className="p-4 rounded-xl bg-[var(--bg-primary)]/40 border border-[var(--border-subtle)] space-y-2">
                <div className="flex justify-between items-center">
                  <label className={labelCls + ' mb-0'}>Aadhaar Card (PDF / Image)</label>
                  {employee?.kyc_documents?.find(d => d.document_type === 'aadhaar') && (
                    <button
                      type="button"
                      onClick={() => openHrDocument(employee.kyc_documents.find(d => d.document_type === 'aadhaar')).catch(() => toast.error('Could not open document'))}
                      className="text-xs text-[var(--status-success)] bg-[var(--status-success)]/15 border border-[var(--status-success)]/30 px-2 py-0.5 rounded hover:underline"
                    >
                      ✓ Previously Uploaded (View)
                    </button>
                  )}
                </div>
                <input
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/jpg"
                  onChange={(e) => {
                    setSaveSucceeded(false);
                    setAadhaarFile(e.target.files?.[0] || null);
                  }}
                  className="w-full text-xs text-[var(--text-muted)] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[var(--accent-primary)]/20 file:text-[var(--accent-primary)] hover:file:bg-[var(--accent-primary)]/30 cursor-pointer"
                />
                {aadhaarFile && (
                  <p className="text-xs text-[var(--accent-primary)]">Selected: {aadhaarFile.name} ({(aadhaarFile.size / 1024).toFixed(1)} KB)</p>
                )}
              </div>

              {/* PAN Card */}
              <div className="p-4 rounded-xl bg-[var(--bg-primary)]/40 border border-[var(--border-subtle)] space-y-2">
                <div className="flex justify-between items-center">
                  <label className={labelCls + ' mb-0'}>PAN Card (PDF / Image)</label>
                  {employee?.kyc_documents?.find(d => d.document_type === 'pan') && (
                    <button
                      type="button"
                      onClick={() => openHrDocument(employee.kyc_documents.find(d => d.document_type === 'pan')).catch(() => toast.error('Could not open document'))}
                      className="text-xs text-[var(--status-success)] bg-[var(--status-success)]/15 border border-[var(--status-success)]/30 px-2 py-0.5 rounded hover:underline"
                    >
                      ✓ Previously Uploaded (View)
                    </button>
                  )}
                </div>
                <input
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/jpg"
                  onChange={(e) => {
                    setSaveSucceeded(false);
                    setPanFile(e.target.files?.[0] || null);
                  }}
                  className="w-full text-xs text-[var(--text-muted)] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[var(--accent-primary)]/20 file:text-[var(--accent-primary)] hover:file:bg-[var(--accent-primary)]/30 cursor-pointer"
                />
                {panFile && (
                  <p className="text-xs text-[var(--accent-primary)]">Selected: {panFile.name} ({(panFile.size / 1024).toFixed(1)} KB)</p>
                )}
              </div>

              {/* 10th Marksheet */}
              <div className="p-4 rounded-xl bg-[var(--bg-primary)]/40 border border-[var(--border-subtle)] space-y-2">
                <div className="flex justify-between items-center">
                  <label className={labelCls + ' mb-0'}>10th Marksheet / Education Certificate (PDF / Image)</label>
                  {employee?.kyc_documents?.find(d => d.document_type === 'marksheet_10th') && (
                    <button
                      type="button"
                      onClick={() => openHrDocument(employee.kyc_documents.find(d => d.document_type === 'marksheet_10th')).catch(() => toast.error('Could not open document'))}
                      className="text-xs text-[var(--status-success)] bg-[var(--status-success)]/15 border border-[var(--status-success)]/30 px-2 py-0.5 rounded hover:underline"
                    >
                      ✓ Previously Uploaded (View)
                    </button>
                  )}
                </div>
                <input
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/jpg"
                  onChange={(e) => {
                    setSaveSucceeded(false);
                    setMarksheetFile(e.target.files?.[0] || null);
                  }}
                  className="w-full text-xs text-[var(--text-muted)] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[var(--accent-primary)]/20 file:text-[var(--accent-primary)] hover:file:bg-[var(--accent-primary)]/30 cursor-pointer"
                />
                {marksheetFile && (
                  <p className="text-xs text-[var(--accent-primary)]">Selected: {marksheetFile.name} ({(marksheetFile.size / 1024).toFixed(1)} KB)</p>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: COMPENSATION OR CONTRACT REMUNERATION */}
          {activeTab === 'compensation' && (
            <div className="space-y-4 pt-1">
              {formData.employment_type === 'contract' ? (
                <div className="p-5 rounded-2xl bg-[var(--bg-primary)]/40 border border-[var(--border-subtle)] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">Contract Remuneration & Terms</h3>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">Fixed contract fee for professional / freelance personnel.</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--status-warning)]/15 text-[var(--status-warning)] border border-[var(--status-warning)]/30">
                      Contract Personnel
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[var(--status-warning)]/10 border border-[var(--status-warning)]/20 text-xs text-[var(--status-warning)] space-y-1">
                    <p className="font-semibold text-[var(--text-primary)]">Exempt from Statutory Payroll & PF/ESI</p>
                    <p className="opacity-90">
                      Contract personnel receive their agreed monthly remuneration without deductions for Employee Provident Fund (PF) or Employee State Insurance (ESI). They are automatically excluded from permanent monthly statutory payroll runs.
                    </p>
                  </div>

                  <div>
                    <label className={labelCls}>Agreed Monthly Contract Fee (₹) *</label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-2.5 text-[var(--text-muted)] font-semibold text-sm">₹</span>
                      <input
                        required
                        type="number"
                        step="0.01"
                        min="1"
                        name="contract_fee"
                        value={formData.contract_fee}
                        onChange={handleChange}
                        className={inputCls + ' pl-8'}
                        placeholder="e.g. 50000"
                      />
                    </div>
                    {formData.contract_fee && Number(formData.contract_fee) > 0 && (
                      <p className="text-xs text-[var(--accent-primary)] mt-1.5 font-medium">
                        Annual Contract Value: ₹{(Number(formData.contract_fee) * 12).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {fieldErrors.salary && (
                    <div className="p-3.5 mb-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 font-medium flex items-center gap-2 animate-fade-in">
                      <span className="font-bold">⚠️</span>
                      <span className="flex-1 leading-relaxed">{fieldErrors.salary}</span>
                    </div>
                  )}
                  <SalaryBreakdownCalculator
                    key={`salary-calc-${calculatorKey}-${employee?.id || 'new'}`}
                    initialMonthlyCtc={initialSalaryProps.monthlyCtc}
                    initialTaxRegime={formData.tax_regime || 'new'}
                    initialWorkState={formData.work_state || companyWorkState}
                    onWorkStateChange={(ws) => {
                      setSaveSucceeded(false);
                      setFormData((prev) => ({ ...prev, work_state: ws }));
                      setSalaryConfig((prev) => (prev ? { ...prev, work_state: ws } : prev));
                    }}
                    initialPfWageComponents={employee?.salary_details?.pf_wage_components || []}
                    structureComponents={employee?.salary_details?.structure_components || null}
                    initialComponents={initialSalaryProps.components}
                    initialBasicPct={initialSalaryProps.basicPct}
                    initialHraPct={initialSalaryProps.hraPct}
                    dateOfJoining={formData.date_of_joining || employee?.date_of_joining || null}
                    onBusyChange={setCalcBusy}
                    onChange={(calcData) => {
                      const session = formSessionRef.current;
                      // Ignore stale calculator responses from a previous open session
                      if (session !== formSessionRef.current) return;
                      setSaveSucceeded(false);
                      setSalaryEdited(true);
                      setSalaryConfig(calcData);
                      setFormData((prev) => ({
                        ...prev,
                        tax_regime: calcData.tax_regime,
                        // formData.work_state is the single source of truth (set by
                        // onWorkStateChange / the Employment tab); a breakdown response must not
                        // overwrite it with the calculator's initial state.
                        work_state: prev.work_state || calcData.work_state,
                      }));
                    }}
                  />
                </>
              )}
            </div>
          )}

          {naConfirmFields && naConfirmFields.length > 0 && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-amber-300 text-xs">
                <span className="text-base leading-none shrink-0">⚠️</span>
                <div className="space-y-1">
                  <p className="font-semibold text-amber-200">
                    The following fields are marked as NA: {naConfirmFields.join(', ')}
                  </p>
                  <p className="text-amber-300/90 leading-relaxed">
                    You can still save this employee, but statutory filings (TDS/EPF/ESIC) or bank payouts for these fields will remain incomplete until updated.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNaConfirmFields(null)}
                  className="btn-secondary px-3 py-1.5 text-xs rounded-lg"
                >
                  Review Fields
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSubmit(null, true)}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Save Anyway with NA'}
                </button>
              </div>
            </div>
          )}

          {/* Actions */}
          {(() => {
            const tabOrder = ['personal', 'employment', 'statutory', 'bank', 'kyc', 'compensation'];
            const currentStepIdx = tabOrder.indexOf(activeTab);
            const isFirstStep = currentStepIdx <= 0;
            const isLastStep = currentStepIdx === tabOrder.length - 1;

            return (
              <div className="pt-4 flex flex-wrap justify-between items-center gap-3 border-t border-[var(--border-subtle)]">
                <div className="flex items-center gap-3">
                  <button type="button" onClick={onClose} className="btn-secondary px-5 py-2 text-sm font-medium rounded-xl">
                    Cancel
                  </button>
                  <span className="text-xs font-mono text-[var(--text-muted)]">
                    Step {currentStepIdx + 1} of {tabOrder.length}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {saveSucceeded && (
                    <span role="status" aria-live="polite" className="text-xs font-medium text-[var(--status-success-text)]">
                      Changes saved
                    </span>
                  )}
                  {!isFirstStep && (
                    <button
                      type="button"
                      onClick={() => setActiveTab(tabOrder[currentStepIdx - 1])}
                      className="btn-secondary px-5 py-2 text-sm font-medium rounded-xl"
                    >
                      ← Previous
                    </button>
                  )}
                  {!isLastStep ? (
                    <button
                      type="button"
                      onClick={() => setActiveTab(tabOrder[currentStepIdx + 1])}
                      className="btn-primary px-5 py-2 text-sm font-medium rounded-xl"
                    >
                      Next →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={loading || calcBusy}
                      aria-busy={calcBusy || undefined}
                      className="btn-primary px-5 py-2 text-sm font-medium rounded-xl disabled:opacity-50 inline-flex items-center gap-2"
                    >
                      {calcBusy && !loading && (
                        <span className="inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                      )}
                      {loading ? 'Saving...' : calcBusy ? 'Updating breakdown…' : 'Save Employee'}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </form>
      </div>

      {/* Quick Add Department Modal */}
      {showAddDept && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl animate-fade-in">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">Add New Department</h3>
              <button
                type="button"
                onClick={() => setShowAddDept(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleQuickAddDepartment} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Department Name *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Sales, Marketing, IT"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddDept(false)}
                  className="btn-secondary px-3 py-1.5 text-xs rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingDept}
                  className="btn-primary px-4 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {addingDept ? 'Creating...' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Add Designation Modal */}
      {showAddDesig && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl animate-fade-in">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">Add New Designation</h3>
              <button
                type="button"
                onClick={() => setShowAddDesig(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleQuickAddDesignation} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Designation Title *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Senior Developer, Sales Executive"
                  value={newDesigName}
                  onChange={(e) => setNewDesigName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddDesig(false)}
                  className="btn-secondary px-3 py-1.5 text-xs rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingDesig}
                  className="btn-primary px-4 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {addingDesig ? 'Creating...' : 'Create Designation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
