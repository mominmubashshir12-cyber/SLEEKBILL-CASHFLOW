import { useRouter as useNextRouter, usePathname as useNextPathname } from "next/navigation";

export function useRouter() {
    const router = useNextRouter();

    return {
        ...router,
        push: (href: string, options?: any) => {
            const match = href.match(/^\/(invoices|quotes|delivery-challans|purchase-bills|items|clients|parties)\/(\d+)(.*)$/);
            if (match) {
                const type = match[1];
                const id = match[2];
                const rest = match[3] ? `&${match[3].replace('?', '')}` : '';
                router.push(`/view?type=${type}&id=${id}${rest}`, options);
            } else {
                router.push(href, options);
            }
        },
        replace: (href: string, options?: any) => {
            const match = href.match(/^\/(invoices|quotes|delivery-challans|purchase-bills|items|clients|parties)\/(\d+)(.*)$/);
            if (match) {
                const type = match[1];
                const id = match[2];
                const rest = match[3] ? `&${match[3].replace('?', '')}` : '';
                router.replace(`/view?type=${type}&id=${id}${rest}`, options);
            } else {
                router.replace(href, options);
            }
        }
    };
}
