"use client";

import ExtensionPageBase, { type ExtensionDetail } from "./ExtensionPageBase";
import EncounterTimer from "./EncounterTimer";
import GastroPatientChart from "./GastroPatientChart";
import type { ComponentProps } from "react";

type Props = ComponentProps<typeof ExtensionPageBase>;

export default function ExtensionPage(props: Props) {
  return (
    <ExtensionPageBase
      {...props}
      detailAdornment={(detail: ExtensionDetail) =>
        props.pluginId === "gastro-clinic" && detail.kind === "encounter"
          ? <EncounterTimer detail={detail} />
          : props.pluginId === "gastro-clinic" && detail.kind === "patient" && props.workspaceId
            ? <GastroPatientChart detail={detail} workspaceId={props.workspaceId} />
            : null
      }
    />
  );
}

export type { ExtensionSummaryCard } from "./ExtensionPageBase";
