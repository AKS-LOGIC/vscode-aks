// aks_copilot notification types (mirrored from aks-copilot-gateway)
export interface aks_copilot_notification_action {
  actionText: string
  actionURL: string
}

export interface aks_copilot_notification {
  id: string
  title: string
  message: string
  action?: aks_copilot_notification_action
  showIn?: string[]
  suggestModelId?: string
}

// Profile types from aks-copilot-gateway
export interface aks_copilot_balance {
  balance: number
}

export interface ProfileData {
  profile: {
    email: string
    name?: string
    organizations?: Array<{ id: string; name: string; role: string }>
    selectedOrganizationId?: string
    hasPersonalAccount?: boolean
  }
  balance: aks_copilot_balance | null
  currentOrgId: string | null
}
