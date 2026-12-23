/** biome-ignore-all lint/suspicious/noTemplateCurlyInString: It's a currency */
export default {
  billingPage: {
    breadcrumb: "Abrechnung",
    cancelAtPeriodEndBanner: {
      button: "Abonnement fortsetzen",
      description: "Dein Abonnement läuft am {{date}} aus.",
      resumeSuccessTitle: "Abonnement fortgesetzt",
      resumingSubscription: "Abonnement wird fortgesetzt ...",
      title: "Dein Abonnement endet bald.",
    },
    cancelSubscriptionModal: {
      cancellingSubscription: "Abonnement wird gekündigt ...",
      changePlan: "Wähle einen anderen Plan",
      confirm: "Abonnement kündigen",
      description:
        "Wenn du dein Abonnement kündigst, verlierst du am Ende deines Abrechnungszeitraums den Zugriff auf deine Vorteile.",
      features: [
        "SSO",
        "Unbegrenzte Mitglieder",
        "Unbegrenzte private Projekte",
        "Prioritäts-Support",
      ],
      successTitle:
        "Abonnement gekündigt. Es bleibt bis zum Ende des Zeitraums aktiv.",
      title: "Bist du sicher, dass du dein Abonnement kündigen möchtest?",
    },
    freeTrialBanner: {
      button: "Zahlungsinformationen hinzufügen",
      description: "Deine kostenlose Testphase endet am {{date}}.",
      modal: {
        description: "Wähle einen Plan, der zu deinen Bedürfnissen passt.",
        title: "Wähle deinen Plan",
      },
      title:
        "Deine Organisation befindet sich derzeit in der kostenlosen Testphase.",
    },
    openingPaymentPortal: "Zahlungseinstellungen werden geöffnet ...",
    pageDescription: "Verwalte deine Abrechnungsinformationen.",
    pageTitle: "Abrechnung",
    paymentFailedBanner: {
      button: "Zahlungsmethode aktualisieren",
      description:
        "Wir konnten deine Karte für die letzte Zahlung nicht belasten. Paystack versucht es erneut, du kannst deine Karte aber schon jetzt aktualisieren.",
      title: "Deine letzte Zahlung ist fehlgeschlagen.",
    },
    paymentInformation: {
      billingEmail: "Rechnungs-E-Mail",
      editButton: "Bearbeiten",
      heading: "Zahlungsinformationen",
    },
    planInformation: {
      currentPlan: "Aktueller Plan",
      heading: "Dein Plan",
      managePlan: "Plan verwalten",
      manageUsers: "Benutzer verwalten",
      managePaymentMethod: "Zahlungsmethode verwalten",
      nextBillingDate: "Nächstes Abrechnungsdatum",
      rateFormatAnnual: "{{amount}} <1>jährlich abgerechnet</1>",
      rateFormatMonthly: "{{amount}} <1>monatlich abgerechnet</1>",
      users: "Benutzer",
      usersFormat: "{{current}} / {{max}}",
    },
    pricingModal: {
      addingPaymentInformation: "Zahlungsinformationen werden hinzugefügt ...",
      addPaymentInformation: "Zahlungsinformationen hinzufügen",
      cancelSubscriptionBanner: {
        button: "Abonnement kündigen",
        description:
          "Nach der Kündigung deines Abonnements kannst du dein Konto bis zum Ende des aktuellen Abrechnungszeitraums weiter nutzen.",
        title: "Abonnement kündigen",
      },
      currentPlan: "Aktueller Plan",
      description: "Wähle einen Plan, der zu deinen Bedürfnissen passt.",
      downgradeButton: "Herabstufen",
      downgrading: "Wird herabgestuft ...",
      switchToAnnualButton: "Zu jährlicher Abrechnung wechseln",
      switchToMonthlyButton: "Zu monatlicher Abrechnung wechseln",
      title: "Plan verwalten",
      upgradeButton: "Upgrade durchführen",
      upgrading: "Upgrade wird durchgeführt ...",
    },
    subscriptionCancelledBanner: {
      button: "Upgrade",
      description:
        "Der kostenlose Plan enthält 5 Dokumente pro Monat und 1 Mitglied, ohne den Assistenten.",
      modal: {
        description: "Wähle einen Plan, der zu deinen Bedürfnissen passt.",
        title: "Wähle einen Plan, um die Grenzen aufzuheben",
      },
      title: "Du nutzt den kostenlosen Plan.",
    },
    updateBillingEmailModal: {
      description: "Deine Rechnungen werden an diese E-Mail-Adresse gesendet.",
      emailInvalid: "Eine gültige E-Mail besteht aus Zeichen, '@' und '.'.",
      emailLabel: "E-Mail",
      emailPlaceholder: "abrechnung@firma.de",
      emailRequired: "Bitte gib eine gültige E-Mail ein (erforderlich).",
      savingChanges: "Änderungen werden gespeichert ...",
      submitButton: "Änderungen speichern",
      successTitle: "Rechnungs-E-Mail aktualisiert",
      title: "Bearbeite deine Rechnungs-E-Mail",
    },
  },
  billingSidebarCard: {
    activeTrial: {
      button: "Zahlungsinformationen hinzufügen",
      description: "Testphase endet am {{date}}.",
      title: "Company Plan (Testphase)",
    },
    billingModal: {
      description: "Wähle einen Plan, der zu deinen Bedürfnissen passt.",
      title: "Wähle deinen Plan",
    },
    subscriptionInactive: {
      button: "Upgrade",
      description: "5 Dokumente pro Monat, 1 Mitglied.",
      modal: {
        description: "Wähle einen Plan, der zu deinen Bedürfnissen passt.",
        title: "Wähle einen Plan, um die Grenzen aufzuheben",
      },
      title: "Kostenloser Plan",
    },
    trialEnded: {
      button: "Upgrade",
      description: "Deine Testphase endete am {{date}}.",
      title: "Kostenloser Plan",
    },
  },
  billingSuccessPage: {
    goToDashboard: "Zum Dashboard",
    pageTitle: "Erfolgreich abonniert!",
    paymentSuccessful: "Zahlung erfolgreich",
    productReady:
      "Dein SaaS-Produkt ist bereit und freut sich darauf, dir zu helfen, deine Zeit optimal zu nutzen und deine Kunden zu bedienen. Verabschiede dich von mühsamer Einrichtung und konzentriere dich aufs Entwickeln.",
    thankYou:
      "Vielen Dank, dass du Sequai vertraust. Deine erfolgreiche Reise zum Aufbau und zur Pflege eines SaaS-Produkts beginnt jetzt!",
  },
  contactSales: {
    company: "Firma",
    companyNameLabel: "Firma",
    companyNamePlaceholder: "Firmenname",
    companyNameRequired: "Bitte gib deinen Firmennamen ein (erforderlich).",
    companyNameTooLong:
      "Dein Firmenname darf nicht mehr als 255 Zeichen enthalten.",
    companyPlaceholder: "Firmenname",
    contactSalesDescription:
      "Wir besprechen deine Anforderungen, führen eine Produktdemo durch und richten den richtigen Plan und Preis für dich ein.",
    contactSalesTitle:
      "Sprich mit unserem Vertriebsteam über deine Bedürfnisse.",
    enterpriseSales: "Enterprise-Vertrieb",
    firstNameLabel: "Vorname",
    firstNamePlaceholder: "Vorname",
    firstNameRequired: "Bitte gib deinen Vornamen ein (erforderlich).",
    firstNameTooLong: "Dein Vorname darf nicht mehr als 255 Zeichen enthalten.",
    lastNameLabel: "Nachname",
    lastNamePlaceholder: "Nachname",
    lastNameRequired: "Bitte gib deinen Nachnamen ein (erforderlich).",
    lastNameTooLong: "Dein Nachname darf nicht mehr als 255 Zeichen enthalten.",
    messageLabel: "Nachricht",
    messagePlaceholder:
      "Beschreibe dein Projekt, deine Bedürfnisse und deinen Zeitplan.",
    messageRequired:
      "Bitte gib eine Nachricht ein, die deine Bedürfnisse beschreibt (erforderlich).",
    messageTooLong:
      "Deine Nachricht darf nicht mehr als 5000 Zeichen enthalten.",
    pageTitle: "Vertrieb kontaktieren",
    phoneNumberLabel: "Telefonnummer",
    phoneNumberPlaceholder: "Wo sollen wir dich anrufen?",
    phoneNumberRequired: "Bitte gib deine Telefonnummer ein (erforderlich).",
    submitButton: "Vertrieb kontaktieren",
    submitButtonLoading: "Vertrieb wird kontaktiert ...",
    submitDisclaimer:
      "Mit dem Absenden dieses Formulars erkläre ich mich damit einverstanden, vom Vertriebsteam kontaktiert zu werden.",
    success: "Erfolg!",
    thankYou:
      "Vielen Dank, dass du uns kontaktiert hast. Wir werden uns in Kürze bei dir melden.",
    workEmailInvalid:
      "Bitte gib eine gültige geschäftliche E-Mail ein, die '@' und '.' enthält.",
    workEmailLabel: "Geschäftliche E-Mail",
    workEmailPlaceholder: "name@firma.de",
    workEmailRequired:
      "Bitte gib deine geschäftliche E-Mail ein (erforderlich).",
    workEmailTooLong:
      "Deine geschäftliche E-Mail darf nicht mehr als 255 Zeichen enthalten.",
  },
  noCurrentPlanModal: {
    annual: "Jährlich",
    disabledPlansAlert: {
      descriptionPlural:
        "Du hast derzeit {{currentSeats}} Benutzer, und der {{plan1Title}}-Plan unterstützt nur {{plan1Capacity}} Benutzer, während der {{plan2Title}}-Plan nur {{plan2Capacity}} Benutzer unterstützt. Bitte wähle einen Plan, der mindestens {{currentSeats}} Plätze unterstützt.",
      descriptionSingular:
        "Du hast derzeit {{currentSeats}} Benutzer, und der {{planTitle}}-Plan unterstützt nur {{planCapacity}} Benutzer. Bitte wähle einen Plan, der mindestens {{currentSeats}} Plätze unterstützt.",
      title: "Warum sind einige Pläne deaktiviert?",
    },
    monthly: "Monatlich",
    tierCardBusy: "Abonnement wird abgeschlossen ...",
    tierCardCta: "Jetzt abonnieren",
  },
  pricing: {
    annual: "Jährlich",
    custom: "Individuell",
    free: "Kostenlos",
    monthly: "Monatlich",
    mostPopular: "Am beliebtesten",
    plans: {
      enterprise: {
        cta: "Vertrieb kontaktieren",
        description:
          "Für große Organisationen, die maßgeschneiderte Lösungen benötigen.",
        features: [
          "Mehr als 25 Mitglieder",
          "Individuelle Bedingungen, mit unserem Team vereinbart",
        ],
        featuresTitle: "Alle Company-Funktionen plus:",
        title: "Enterprise",
      },
      high: {
        cta: "14 Tage kostenlos testen",
        description:
          "Für Unternehmen, in denen mehrere Personen den Verkauf übernehmen.",
        features: ["Bis zu 25 Mitglieder"],
        featuresTitle: "Alles in Team plus:",
        title: "Company",
      },
      free: {
        cta: "Jetzt starten",
        description: "Für Ein-Personen-Unternehmen, die gerade erst anfangen.",
        features: [
          "5 Dokumente pro Monat",
          "Buchungsformulare und Verkaufsräume",
          "Workflows für jeden Verkauf",
          "Kunden zahlen über Paystack",
          "1 Mitglied",
        ],
        featuresTitle: "Das ist enthalten:",
        title: "Kostenlos",
      },
      mid: {
        cta: "14 Tage kostenlos testen",
        description:
          "Für ein kleines Team, das Verkäufe und Dokumente gemeinsam nutzt.",
        features: [
          "Unbegrenzte Dokumente",
          "KI-Assistent",
          "Bis zu 5 Mitglieder",
        ],
        featuresTitle: "Alles im kostenlosen Plan plus:",
        title: "Team",
      },
    },
    price: "{{price}} <1>/Monat</1>",
    priceAnnual: "{{price}} <1>/Jahr</1>",
    saveAnnually: "Zahle 10 Monate und erhalte 12 mit dem Jahresplan.",
    twoMonthsFree: "2 Monate gratis",
  },
  pricingPage: {
    pageDescription:
      "Starte kostenlos. Wechsle, wenn du mehr Dokumente, mehr Personen oder den Assistenten brauchst.",
    pageTitle: "Preise",
    pricingHeading: "Wähle deinen Plan",
  },
} satisfies typeof import("../en/billing").default;
