import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listActiveCategories } from "@/lib/merchant";
import { SignupForm } from "@/components/auth/signup-form";
import { MerchantSignupForm } from "@/components/auth/merchant-signup-form";

export const metadata: Metadata = {
  title: "Join Coupersville",
  description: "Open your door in Coupersville. Create your business account to publish digital coupons for your stores.",
};

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <Suspense fallback={<p>Loading</p>}>
      <SignupContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignupContent({ searchParams }: { searchParams: PageProps<"/signup">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;

  if (params.type === "merchant") {
    const categories = await listActiveCategories();
    return (
      <>
        <h1 className="wordmark text-3xl text-primary">Open your door in Coupersville.</h1>
        <p className="mt-2 mb-8">
          Join a growing community of businesses giving customers more reasons to discover, visit and return. Start by creating your
          business account.
        </p>
        <MerchantSignupForm categories={categories.map((c) => ({ id: c.id, name: c.name }))} />
        <SignupHelpLink />
      </>
    );
  }

  return (
    <>
      <h1 className="wordmark text-3xl text-primary">Create an account</h1>
      <p className="mt-2 mb-6">Browse freely. An account lets you save and redeem coupons.</p>
      <SignupForm next={next} />
      <SignupHelpLink />
    </>
  );
}

function SignupHelpLink() {
  return (
    <p className="mt-4 text-center text-sm">
      <Link href="/contact" className="inline-block py-3 font-medium text-primary underline underline-offset-4">
        Having Trouble Creating An Account?
      </Link>
    </p>
  );
}
