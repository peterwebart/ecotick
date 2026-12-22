import { ServicePageTemplate } from "@/components/service/ServicePageTemplate";
import { JobberRequestForm } from "@/components/quote/JobberRequestForm";
import { Container } from "@/components/ui/Container";
import { largeProperty as page } from "@/content/services";
import { images } from "@/content/images";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: page.metaTitle,
  description: page.metaDescription,
  path: `/${page.slug}`,
});

export default function Page() {
  return (
    <>
      <ServicePageTemplate
        page={page}
        hero={images.largeProperty}
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Services", path: "/services" },
          { name: "Large Properties", path: `/${page.slug}` },
        ]}
      />

      {/*
        Brief section 10 asks for a dedicated B2B lead form here. It shows the
        same Jobber request form as /get-a-quote. To ask large properties
        different questions, create a second form in Jobber and point this page
        at it.
      */}
      <section aria-labelledby="lp-form-heading" className="bg-surface-alt py-16">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <h2 id="lp-form-heading" className="text-h2 font-display">
              Large-property assessment request
            </h2>
            <p className="mt-4 max-w-md text-ink-700">
              Tell us the acreage, how the land is used and any current pest concerns. We will use these details to prepare a zoned treatment plan and a quote.
            </p>
          </div>
          <JobberRequestForm lazy />
        </Container>
      </section>
    </>
  );
}
