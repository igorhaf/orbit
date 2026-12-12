"use client";

import ExtensionPageBase, { type ExtensionDetail as SharedExtensionDetail } from "./ExtensionPageBase";
import GastroRecordsPageBase, { type ExtensionDetail as GastroExtensionDetail, type ExtensionSummaryCard } from "../gastro-clinic/GastroRecordsPageBase";
import EncounterTimer from "./EncounterTimer";
import GastroPatientChart from "./GastroPatientChart";
import GastroInsuranceProviderPatients from "./GastroInsuranceProviderPatients";
import type { ComponentProps } from "react";

type Props = ComponentProps<typeof ExtensionPageBase>;

function GastroRecordsPage(props: Props & { summaryCards?: ExtensionSummaryCard[] }) {
  return (
    <GastroRecordsPageBase
      {...props}
      detailAdornment={(detail: GastroExtensionDetail, workspaceId?: string) =>
        props.pluginId === "gastro-clinic" && detail.kind === "encounter"
          ? <EncounterTimer detail={detail} />
          : props.pluginId === "gastro-clinic" && detail.kind === "patient" && workspaceId
            ? <GastroPatientChart detail={detail} workspaceId={workspaceId} />
            : props.pluginId === "gastro-clinic" && detail.kind === "insurance_provider" && workspaceId
              ? <GastroInsuranceProviderPatients provider={detail} workspaceId={workspaceId} />
            : null
      }
    />
  );
}

export default function ExtensionPage(props: Props) {
  if (props.pluginId === "gastro-clinic") return <GastroRecordsPage {...props} />;
  return <ExtensionPageBase {...props} detailAdornment={(detail: SharedExtensionDetail, workspaceId?: string) => props.detailAdornment?.(detail, workspaceId) ?? null} />;
}

export type { ExtensionSummaryCard } from "../gastro-clinic/GastroRecordsPageBase";
