import Image from 'next/image';
import { TickCircle } from 'iconsax-reactjs';
import { cn } from '@/lib/utils';
import { getPasswordRequirements } from '../utils';

interface PasswordRequirementsProps {
  password: string;
}

/** Live password-rule feedback shown under the Set Password field. */
function PasswordRequirements({ password }: PasswordRequirementsProps) {
  return (
    <ul className="flex flex-col gap-1.5">
      {getPasswordRequirements(password).map((requirement) => (
        <li
          key={requirement.label}
          className={cn(
            'flex items-center gap-1.5 font-body text-[13px] leading-[150%] font-normal tracking-normal text-[#7A7168]',
            requirement.met ? 'text-success-600' : 'text-muted-foreground',
          )}
        >
          {requirement.met ? (
            <TickCircle
              variant="Linear"
              strokeWidth={1.5}
              className="size-4 shrink-0 text-success-500"
              aria-hidden="true"
            />
          ) : (
            <Image
              src="/Validation%20Icon.svg"
              alt=""
              width={16}
              height={16}
              className="size-4 shrink-0"
              aria-hidden="true"
            />
          )}
          {requirement.label}
        </li>
      ))}
    </ul>
  );
}

export { PasswordRequirements };
