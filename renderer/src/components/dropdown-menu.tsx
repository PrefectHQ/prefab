import { Menu } from "@base-ui/react/menu";
import {
  Children,
  useState,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import { useIcon } from "@/lib/icons";
import { cn } from "@/lib/utils";
import {
  getAccessibleNameProps,
  type AccessibleNameProps,
} from "../accessibility";
import { OverlayProvider } from "../overlay-context";
import { usePortalContainer } from "../portal-container";
import { renderButtonTrigger } from "./overlay-trigger";

interface DropdownMenuProps extends AccessibleNameProps {
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
  children?: ReactNode;
}

export function PrefabDropdownMenu({
  side = "bottom",
  className,
  children,
  ...accessibleName
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const container = usePortalContainer();
  const [trigger, ...items] = Children.toArray(children);
  if (!trigger) return null;

  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      {renderButtonTrigger(
        trigger,
        (button) => (
          <Menu.Trigger render={button} />
        ),
        <Menu.Trigger>{trigger}</Menu.Trigger>,
      )}
      <Menu.Portal container={container}>
        <Menu.Positioner
          side={side}
          sideOffset={4}
          align="start"
          positionMethod="fixed"
          className="isolate z-50"
        >
          <Menu.Popup
            {...getAccessibleNameProps(accessibleName)}
            data-slot="dropdown-menu-content"
            className={cn(
              "pf-dropdown-menu-content pointer-events-auto max-h-(--available-height) origin-(--transform-origin) overflow-x-hidden overflow-y-auto outline-hidden",
              className,
            )}
          >
            <OverlayProvider close={() => setOpen(false)}>
              {items}
            </OverlayProvider>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

interface DropdownMenuItemProps extends AccessibleNameProps {
  label: string;
  icon?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  onClick?: MouseEventHandler<HTMLDivElement>;
}

export function PrefabDropdownMenuItem({
  label,
  icon,
  id,
  disabled,
  className,
  onClick,
  ...accessibleName
}: DropdownMenuItemProps) {
  const Icon = useIcon(icon);
  return (
    <Menu.Item
      {...getAccessibleNameProps(accessibleName)}
      id={id}
      label={label}
      disabled={disabled}
      onClick={onClick}
      data-slot="dropdown-menu-item"
      className={cn(
        "pf-dropdown-menu-item pf-action-cursor flex select-none items-center outline-hidden data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
    >
      {Icon && <Icon aria-hidden="true" />}
      {label}
    </Menu.Item>
  );
}
