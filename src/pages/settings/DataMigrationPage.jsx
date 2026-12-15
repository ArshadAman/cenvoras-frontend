import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  ArrowUpTrayIcon,
  ArchiveBoxIcon,
  ArrowDownTrayIcon,
  ShieldExclamationIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import { getUserProfile } from '../../api/users';
import {
  previewMargFile,
  dryRunMargFile,
  commitMargFile,
  dryRunMargDbf,
  commitMargDbf,
  dryRunTallyXml,
  commitTallyXml,
} from '../../api/migration';
import SourcePicker from '../../components/migration/SourcePicker';
import { MIGRATION_SOURCES } from '../../components/migration/migrationSources';
import MargColumnMapper from '../../components/migration/MargColumnMapper';
import DryRunReview from '../../components/migration/DryRunReview';
import CommitResultBanner from '../../components/migration/CommitResultBanner';
import LegacyArchiveTab from '../../components/migration/LegacyArchiveTab';
import BackupExportTab from '../../components/migration/BackupExportTab';
import {
  extractApiError,
  migrationMotion,
  stepSlideVariants,
  tabFadeVariants,
} from '../../components/migration/migrationMotion';

const TABS = [
  { id: 'import', label: 'Import Data', icon: ArrowUpTrayIcon },
  { id: 'archive', label: 'Legacy Archive', icon: ArchiveBoxIcon },
  { id: 'backup', label: 'Backup & Export', icon: ArrowDownTrayIcon },
];

const DataMigrationPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = TABS.some((t) => t.id === rawTab) ? rawTab : 'import';

  const { data: profileData } = useQuery({
    queryKey: ['profile'],
    queryFn: getUserProfile,
  });

  // Backend _IsRootTenantAdmin enforces role === 'admin' && parent_id === null
  const isNonRootAdmin = Boolean(
    profileData?.profile && profileData.profile.parent_id != null
  );

  // Import wizard state
  const [source, setSource] = useState('tally_xml');
  const [step, setStep] = useState('source'); // source | map | review | done
  const [stepDir, setStepDir] = useState(1);
  const [file, setFile] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [commitError, setCommitError] = useState(null);
  const [busy, setBusy] = useState(false);

  const [previewData, setPreviewData] = useState(null);
  const [sheetType, setSheetType] = useState('products');
  const [mapping, setMapping] = useState({});
  const [dryRunReport, setDryRunReport] = useState(null);
  const [commitResult, setCommitResult] = useState(null);

  const sourceMeta = useMemo(
    () => MIGRATION_SOURCES.find((s) => s.id === source) || MIGRATION_SOURCES[0],
    [source]
  );

  const setActiveTab = (tabId) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tabId);
      return next;
    });
  };

  const resetWizard = (nextSource = source) => {
    setSource(nextSource);
    setStepDir(-1);
    setStep('source');
    setFile(null);
    setUploadError(null);
    setCommitError(null);
    setPreviewData(null);
    setSheetType('products');
    setMapping({});
    setDryRunReport(null);
    setCommitResult(null);
  };

  const handleSelectSource = (nextSource) => {
    if (nextSource === source) return;
    resetWizard(nextSource);
  };

  const handleFileChange = (nextFile, errMessage) => {
    setFile(nextFile);
    setUploadError(errMessage || null);
    setCommitError(null);
    setPreviewData(null);
    setDryRunReport(null);
    setCommitResult(null);
  };

  const goToStep = (nextStep, direction = 1) => {
    setStepDir(direction);
    setStep(nextStep);
  };

  const handleSourceContinue = async () => {
    if (!file) return;
    setUploadError(null);
    setCommitError(null);
    setBusy(true);
    try {
      if (source === 'marg_excel') {
        const preview = await previewMargFile(file);
        setPreviewData(preview);
        setSheetType(preview?.detected_type || 'products');
        setMapping(preview?.suggested_mapping || {});
        goToStep('map', 1);
      } else if (source === 'marg_dbf') {
        const report = await dryRunMargDbf(file);
        setDryRunReport(report);
        goToStep('review', 1);
      } else {
        const report = await dryRunTallyXml(file);
        setDryRunReport(report);
        goToStep('review', 1);
      }
    } catch (err) {
      setUploadError(extractApiError(err, 'Could not process the uploaded file.'));
    } finally {
      setBusy(false);
    }
  };

  const handleMargDryRun = async () => {
    if (!file) return;
    setCommitError(null);
    setBusy(true);
    try {
      const cleanMapping = Object.fromEntries(
        Object.entries(mapping || {}).filter(([, val]) => Boolean(val))
      );
      const report = await dryRunMargFile(file, {
        sheetType,
        customMapping: cleanMapping,
      });
      setDryRunReport(report);
      goToStep('review', 1);
    } catch (err) {
      toast.error(extractApiError(err, 'Dry-run validation failed.'));
    } finally {
      setBusy(false);
    }
  };

  const handleCommit = async () => {
    if (!file) return;
    setCommitError(null);
    setBusy(true);
    try {
      let res;
      if (source === 'marg_excel') {
        const cleanMapping = Object.fromEntries(
          Object.entries(mapping || {}).filter(([, val]) => Boolean(val))
        );
        res = await commitMargFile(file, {
          sheetType,
          customMapping: cleanMapping,
        });
      } else if (source === 'marg_dbf') {
        res = await commitMargDbf(file);
      } else {
        res = await commitTallyXml(file);
      }
      setCommitResult(res);
      goToStep('done', 1);
      toast.success('Migration committed successfully.');
    } catch (err) {
      const status = err?.response?.status;
      const data = err?.response?.data;
      if (status === 422 && Array.isArray(data?.blockers)) {
        setDryRunReport((prev) => ({
          ...(prev || {}),
          can_commit: false,
          blockers: data.blockers,
          summary: {
            ...(prev?.summary || {}),
            blocker_count: data.blockers.length,
          },
        }));
        setCommitError(data.error || 'Commit blocked by validation errors. Review blockers below.');
      } else {
        setCommitError(extractApiError(err, 'Commit failed. No partial changes were saved.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const stepperItems = useMemo(() => {
    if (source === 'marg_excel') {
      return [
        { id: 'source', label: 'Source & File' },
        { id: 'map', label: 'Column Map' },
        { id: 'review', label: 'Validate' },
        { id: 'done', label: 'Complete' },
      ];
    }
    return [
      { id: 'source', label: 'Source & File' },
      { id: 'review', label: 'Validate' },
      { id: 'done', label: 'Complete' },
    ];
  }, [source]);

  const currentStepIdx = stepperItems.findIndex((s) => s.id === step);

  return (
    <div className="min-h-full bg-cenvora-canvas text-cenvora-text pb-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Header */}
        <header className="space-y-1.5">
          <h1
            className="font-semibold tracking-tight text-cenvora-text"
            style={{ fontSize: 'clamp(1.375rem, 2.2vw, 1.875rem)', lineHeight: 1.2 }}
          >
            Data Migration & Backup
          </h1>
          <p className="text-sm text-cenvora-text-secondary max-w-prose">
            Bring TallyPrime XML or Marg ERP 9+ masters, batches, and opening balances into Cenvora safely with an in-memory dry-run gate.
          </p>
        </header>

        {/* Tab Bar with shared-element active indicator */}
        <div
          role="tablist"
          aria-label="Data migration sections"
          className="flex items-center gap-1 overflow-x-auto border-b border-hairline pb-px"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={[
                  'relative shrink-0 inline-flex items-center gap-2 px-4 min-h-[44px] text-sm font-medium transition-colors rounded-t-lg',
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign',
                  isActive ? 'text-sovereign' : 'text-cenvora-text-secondary hover:text-cenvora-text',
                ].join(' ')}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{tab.label}</span>
                {isActive && (
                  <Motion.span
                    layoutId="migration-active-tab"
                    transition={migrationMotion.spring.pill}
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-sovereign rounded-full"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Non-root admin guard */}
        {activeTab !== 'archive' && isNonRootAdmin ? (
          <div
            role="alert"
            className="rounded-xl border p-5 flex items-start gap-3"
            style={{
              backgroundColor: 'var(--status-warning-bg)',
              borderColor: 'var(--status-warning-border)',
              color: 'var(--status-warning-text)',
            }}
          >
            <ShieldExclamationIcon className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold">Primary business admin required</h2>
              <p className="text-sm text-cenvora-text-secondary">
                Only the root tenant admin account can run data migrations or download full business backups. You can still browse the Legacy Archive tab.
              </p>
            </div>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            {activeTab === 'import' && (
              <Motion.section
                key="tab-import"
                variants={tabFadeVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="space-y-6"
              >
                {/* Stepper */}
                <nav aria-label="Migration progress" className="flex items-center gap-2 overflow-x-auto pb-1">
                  {stepperItems.map((item, idx) => {
                    const isCompleted = idx < currentStepIdx;
                    const isCurrent = idx === currentStepIdx;
                    return (
                      <React.Fragment key={item.id}>
                        <div className="flex items-center gap-2 shrink-0">
                          <div
                            className={[
                              'w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold border tabular-nums',
                              isCompleted
                                ? 'border-transparent'
                                : isCurrent
                                  ? 'bg-sovereign border-sovereign text-white'
                                  : 'bg-obsidian-elevated border-hairline text-cenvora-text-muted',
                            ].join(' ')}
                            style={
                              isCompleted
                                ? {
                                    backgroundColor: 'var(--status-success-fill)',
                                    color: 'var(--status-success-on-fill)',
                                  }
                                : undefined
                            }
                          >
                            {isCompleted ? <CheckIcon className="w-4 h-4" aria-hidden="true" /> : idx + 1}
                          </div>
                          <span
                            className={[
                              'text-xs font-medium',
                              isCurrent ? 'text-cenvora-text font-semibold' : 'text-cenvora-text-muted',
                            ].join(' ')}
                          >
                            {item.label}
                          </span>
                        </div>
                        {idx < stepperItems.length - 1 && (
                          <div className="h-px flex-1 min-w-[20px] bg-hairline" aria-hidden="true" />
                        )}
                      </React.Fragment>
                    );
                  })}
                </nav>

                {/* Step surface */}
                <div className="rounded-2xl border border-hairline bg-cenvora-surface/40 p-4 sm:p-6 overflow-hidden">
                  <AnimatePresence mode="wait" custom={stepDir} initial={false}>
                    {step === 'source' && (
                      <Motion.div
                        key="step-source"
                        custom={stepDir}
                        variants={stepSlideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                      >
                        <SourcePicker
                          selectedSource={source}
                          onSelectSource={handleSelectSource}
                          file={file}
                          onFileChange={handleFileChange}
                          error={uploadError}
                          onClearError={() => setUploadError(null)}
                          busy={busy}
                          onContinue={handleSourceContinue}
                        />
                      </Motion.div>
                    )}

                    {step === 'map' && (
                      <Motion.div
                        key="step-map"
                        custom={stepDir}
                        variants={stepSlideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                      >
                        <MargColumnMapper
                          previewData={previewData}
                          sheetType={sheetType}
                          onSheetTypeChange={setSheetType}
                          mapping={mapping}
                          onMappingChange={setMapping}
                          busy={busy}
                          onBack={() => goToStep('source', -1)}
                          onRunDryRun={handleMargDryRun}
                        />
                      </Motion.div>
                    )}

                    {step === 'review' && (
                      <Motion.div
                        key="step-review"
                        custom={stepDir}
                        variants={stepSlideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                      >
                        <DryRunReview
                          sourceLabel={sourceMeta.title}
                          fileName={file?.name || ''}
                          report={dryRunReport}
                          commitError={commitError}
                          busy={busy}
                          onBack={() => goToStep(source === 'marg_excel' ? 'map' : 'source', -1)}
                          onCommit={handleCommit}
                        />
                      </Motion.div>
                    )}

                    {step === 'done' && (
                      <Motion.div
                        key="step-done"
                        custom={stepDir}
                        variants={stepSlideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                      >
                        <CommitResultBanner
                          result={commitResult}
                          onOpenArchive={() => setActiveTab('archive')}
                          onStartAnother={() => resetWizard(source)}
                        />
                      </Motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </Motion.section>
            )}

            {activeTab === 'archive' && (
              <Motion.section
                key="tab-archive"
                variants={tabFadeVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <LegacyArchiveTab onGoToImport={() => setActiveTab('import')} />
              </Motion.section>
            )}

            {activeTab === 'backup' && (
              <Motion.section
                key="tab-backup"
                variants={tabFadeVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <BackupExportTab />
              </Motion.section>
            )}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
};

export default DataMigrationPage;
