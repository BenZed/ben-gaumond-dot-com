import { Image } from '@mantine/core'

const PROFILE_MARK_INTRINSIC_SIZE = 160

export type ProfileMarkProps = {
  readonly src: string
  readonly size: string
}

export function ProfileMark({ size, src }: ProfileMarkProps) {
  return (
    <Image
      src={src}
      alt=""
      w={size}
      h={size}
      radius="50%"
      width={PROFILE_MARK_INTRINSIC_SIZE}
      height={PROFILE_MARK_INTRINSIC_SIZE}
    />
  )
}
