"use client";
import { CalendarIntegrationsBase, type CalendarIntegrationsProps } from "./calendar-integrations-base";
export function CalendarIntegrations(props: CalendarIntegrationsProps = {}) {
  return <CalendarIntegrationsBase {...props} appearance="workspace" />;
}
