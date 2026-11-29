import type { MeResponseDtoData } from '~/shared/api/generated/model/me'
import { MeResponseDtoDataRolesItem } from '~/shared/api/generated/model/me'

export function canCreatePersonalRequest(profile: MeResponseDtoData | undefined): boolean {
  return (
    !!profile &&
    profile.employee.unplaced === false &&
    profile.roles.length === 1 &&
    (
      [
        MeResponseDtoDataRolesItem.EMPLOYEE,
        MeResponseDtoDataRolesItem.MANAGER,
        MeResponseDtoDataRolesItem.IT_ADMIN,
        MeResponseDtoDataRolesItem.FINANCE
      ] as readonly string[]
    ).includes(profile.roles[0])
  )
}
