import { CONTACT_EMAIL, type TextKey } from '@/entities/ContactContent';
import { SOCIAL_LINKS } from '@/entities/Developer';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { toSafeHref } from '@/shared/lib/utils';
import { useDispatch } from 'react-redux';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { apiSlice } from '@/shared/api/apiSlice';
import { AnimatedSection } from '@/shared/ui/AnimatedSection';
import { Button } from '@/shared/ui/Button';
import { CardGrid, ContactCard } from '@/shared/ui/Card';
import { Container } from '@/shared/ui/Container';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Form } from '@/shared/ui/Form';
import { Heading } from '@/shared/ui/Heading';
import { Icon } from '@/shared/ui/Icon';
import { Input, InputEmail } from '@/shared/ui/Input';
import { Link } from '@/shared/ui/Link';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Section } from '@/shared/ui/Section';
import { Skeleton } from '@/shared/ui/Skeleton';
import { Textarea } from '@/shared/ui/Textarea';
import { Mail } from 'lucide-react';
import { useContactForm } from '../../hooks/useContactForm';
import type { ContactProps } from '../../model/types/types';
import styles from './Contact.module.scss';

export function Contact({ content, status, onRetry }: ContactProps) {
  const { t, language } = useLanguage();

  // Bare renders (tests / Storybook) without BOTH content and status keep
  // the legacy constant fallback. HomePage always passes both (content may
  // be null), so production never falls back to the seed.
  const usesLegacyFallback = content === undefined && status === undefined;
  const document = usesLegacyFallback ? undefined : (content ?? null);

  const email = usesLegacyFallback ? CONTACT_EMAIL : (document?.email?.trim() ?? '');

  // E2 §4.5 states: first-load skeleton only when nothing is loaded yet;
  // a background refetch or rejected refetch with loaded content keeps it.
  const hasLoadedContent = document !== null;
  const isFirstLoad = !usesLegacyFallback && status === 'pending' && !hasLoadedContent;
  const isError = !usesLegacyFallback && status === 'rejected' && !hasLoadedContent;
  const showContent = !isFirstLoad && !isError;

  // contact-rows-crud R-1: per-key `?.` — an admin-deleted row falls back
  // to the i18n default instead of throwing on `undefined[language]`.
  const text = (key: TextKey): string => document?.texts?.[key]?.[language] ?? t(key);

  const serverSocialLinks: Array<{ key: string; name: string; href: string }> = [];
  if (!usesLegacyFallback) {
    for (const [key, link] of Object.entries(document?.socialLinks ?? {})) {
      const href = toSafeHref(link?.href);
      if (!href) continue; // hide unsafe schemes on the vitrina
      const name = link.name?.trim() || key;
      serverSocialLinks.push({ key, name, href });
    }
  }

  // ✅ Используем хук формы (внутри уже есть Toast); admin-edited
  // formTexts reach the Create toasts via the texts option (R-11).
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const {
    formData,
    status: formStatus,
    setFormData,
    handleSubmit,
  } = useContactForm({
    texts: document?.formTexts,
    send: async () => {
      await dispatch(
        apiSlice.endpoints.createContactMessage.initiate({
          email: formData.email,
          subject: formData.name?.trim() ? formData.name.trim().slice(0, 120) : undefined,
          body: formData.message,
          locale: language as 'en' | 'ru',
          source: 'web-form',
        })
      ).unwrap();
    },
  });

  return (
    <Section id="contact" size="xl" className={styles.container}>
      <Container size="lg" padding="lg">
        <AnimatedSection animation="fadeUp">
          <Heading level={2} theme="inverted" className={styles.title}>
            {t('contact')}
          </Heading>
        </AnimatedSection>

        {isFirstLoad && (
          <div data-testid="contact-skeleton" aria-busy="true" aria-label={t('contactLoading')}>
            <CardGrid columns={2} gap="lg">
              {[0, 1].map((index) => (
                <Skeleton key={index} variant="rounded" width="100%" height={220} />
              ))}
            </CardGrid>
          </div>
        )}

        {isError && (
          <div data-testid="contact-error" role="alert">
            <EmptyState
              title={t('contactLoadError')}
              action={
                <Button type="button" variant="outline" onClick={() => onRetry?.()}>
                  {t('contactRetry')}
                </Button>
              }
            />
          </div>
        )}

        {showContent && (
          <CardGrid columns={2} gap="lg">
            <AnimatedSection delay={200}>
              <div className={styles.formContainer}>
                {/* Браузерная валидация отключена (своя в хуке) */}
                <Form onSubmit={handleSubmit} className={styles.form}>
                  {/* Имя */}
                  <Input
                    type="text"
                    name="user_name"
                    label={text('nameField')}
                    placeholder={text('namePlaceholder')}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    disabled={formStatus === 'submitting'}
                    fullWidth
                    required
                  />

                  {/* Email */}
                  <InputEmail
                    name="user_email"
                    label={text('email')}
                    placeholder={text('emailPlaceholder')}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    disabled={formStatus === 'submitting'}
                    fullWidth
                    required
                  />

                  {/* Сообщение */}
                  <Textarea
                    name="message"
                    label={text('message')}
                    placeholder={text('messagePlaceholder')}
                    rows={4}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    disabled={formStatus === 'submitting'}
                    required
                    variant="outline"
                    size="md"
                    resize="none"
                    fullWidth
                  />

                  {/* Кнопка отправки */}
                  <Button type="submit" loading={formStatus === 'submitting'} fullWidth>
                    {formStatus === 'submitting' ? text('sending') : text('sendMessage')}
                  </Button>

                  {/* ✅ УБРАНЫ блоки errorMessage и successMessage */}
                  {/* Теперь уведомления показываются через Toast */}
                </Form>

                {/* Прямой email + социальные ссылки (audit P1: видимый mailto) */}
                <div className={styles.socialLinks}>
                  {email ? (
                    <Link
                      href={`mailto:${email}`}
                      variant="text-on-dark"
                      showExternalIcon={false}
                      icon={<Icon name={Mail} size="sm" color="inherit" decorative />}
                    >
                      {email}
                    </Link>
                  ) : null}
                  {usesLegacyFallback
                    ? SOCIAL_LINKS.map((link, index: number) => (
                        <Link
                          key={index}
                          href={link.href}
                          external
                          variant="text-on-dark"
                          showExternalIcon={false}
                          icon={<Icon name={link.icon} size="sm" color="inherit" decorative />}
                        >
                          {link.name}
                        </Link>
                      ))
                    : serverSocialLinks.map((link) => (
                        <Link
                          key={link.key}
                          href={link.href}
                          external
                          variant="text-on-dark"
                          showExternalIcon={false}
                        >
                          {link.name}
                        </Link>
                      ))}
                </div>
              </div>
            </AnimatedSection>

            {/* Декоративная секция */}
            <AnimatedSection delay={400}>
              <ContactCard
                title={t('contact')}
                icon={<Icon name={Mail} size={40} color="var(--color-accent)" decorative />}
              >
                <Paragraph theme="muted" align="center">
                  {text('contactDescription')}
                </Paragraph>
                <Paragraph size="s" align="center">
                  {text('responseTimeHint')}
                </Paragraph>
              </ContactCard>
            </AnimatedSection>
          </CardGrid>
        )}
      </Container>
    </Section>
  );
}
