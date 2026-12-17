using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using ResumeService.Application.Interfaces;
using ResumeService.Domain.Entities;
using System.Text.Json;

namespace ResumeService.Infrastructure.Services;

public class PdfGeneratorService : IPdfGeneratorService
{
    private static readonly string PrimaryColor = "#3D0C11";
    private static readonly string LightGray = "#F5F5F5";
    private static readonly string MediumGray = "#6B6B6B";
    private static readonly string DarkText = "#1A1A1A";
    private static readonly string BorderColor = "#E0E0E0";

    public byte[] GeneratePdf(Resume resume)
    {
        QuestPDF.Settings.License = LicenseType.Community;

        return resume.TemplateId switch
        {
            "Modern" => GenerateModernPdf(resume),
            "Minimal" => GenerateMinimalPdf(resume),
            "Creative" => GenerateCreativePdf(resume),
            _ => GenerateClassicPdf(resume)
        };
    }

    private static List<string> GetCertifications(Resume resume)
    {
        if (string.IsNullOrWhiteSpace(resume.Certifications)) return [];
        try { return JsonSerializer.Deserialize<List<string>>(resume.Certifications) ?? []; }
        catch { return [resume.Certifications]; }
    }

    // ── CLASSIC ──────────────────────────────────────────────────────────────
    private static byte[] GenerateClassicPdf(Resume resume)
    {
        var certs = GetCertifications(resume);
        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.MarginHorizontal(1.8f, Unit.Centimetre);
                page.MarginVertical(1.5f, Unit.Centimetre);
                page.DefaultTextStyle(x => x.FontSize(10).FontColor(DarkText));

                page.Content().Column(col =>
                {
                    // Header
                    col.Item().BorderBottom(2).BorderColor(PrimaryColor).PaddingBottom(8).Column(h =>
                    {
                        h.Item().Text(resume.Title).Bold().FontSize(22).FontColor(PrimaryColor);
                        if (!string.IsNullOrEmpty(resume.Summary))
                            h.Item().PaddingTop(4).Text(resume.Summary).FontSize(9.5f).FontColor(MediumGray).Italic();
                    });

                    col.Item().PaddingTop(12);

                    // Experience
                    if (resume.Experiences.Any())
                    {
                        col.Item().Column(s =>
                        {
                            s.Item().SectionHeader("EXPERIENCE");
                            foreach (var exp in resume.Experiences)
                            {
                                s.Item().PaddingTop(6).Column(c =>
                                {
                                    c.Item().Text(t =>
                                    {
                                        t.Span(exp.JobTitle).Bold().FontSize(11);
                                        t.Span($"  ·  {exp.Company}").FontColor(MediumGray);
                                    });
                                    c.Item().Text($"{exp.StartDate} – {(exp.IsCurrentRole ? "Present" : exp.EndDate)}")
                                        .FontSize(9).FontColor(MediumGray);
                                    if (!string.IsNullOrEmpty(exp.Description))
                                        c.Item().PaddingTop(2).Text(exp.Description).FontSize(9.5f);
                                });
                            }
                        });
                        col.Item().PaddingTop(10);
                    }

                    // Education
                    if (resume.Educations.Any())
                    {
                        col.Item().Column(s =>
                        {
                            s.Item().SectionHeader("EDUCATION");
                            foreach (var edu in resume.Educations)
                            {
                                s.Item().PaddingTop(6).Column(c =>
                                {
                                    c.Item().Text(t =>
                                    {
                                        t.Span(edu.Degree).Bold().FontSize(11);
                                        if (!string.IsNullOrEmpty(edu.FieldOfStudy))
                                            t.Span($" in {edu.FieldOfStudy}").FontColor(MediumGray);
                                    });
                                    c.Item().Text(edu.Institution).FontColor(MediumGray);
                                    c.Item().Text($"{edu.StartDate} – {(edu.Current ? "Present" : edu.EndDate)}")
                                        .FontSize(9).FontColor(MediumGray);
                                });
                            }
                        });
                        col.Item().PaddingTop(10);
                    }

                    // Skills — render as inline text spans that wrap naturally
                    if (resume.Skills.Any())
                    {
                        col.Item().Column(s =>
                        {
                            s.Item().SectionHeader("SKILLS");
                            var skillList = resume.Skills.ToList();
                            s.Item().PaddingTop(6).Text(t =>
                            {
                                for (int i = 0; i < skillList.Count; i++)
                                {
                                    var skill = skillList[i];
                                    var label = skill.Level != null
                                        ? $"{skill.Name} ({skill.Level})"
                                        : skill.Name;
                                    t.Span(label).FontSize(9.5f);
                                    if (i < skillList.Count - 1)
                                        t.Span("   ·   ").FontSize(9.5f).FontColor(MediumGray);
                                }
                            });
                        });
                        col.Item().PaddingTop(10);
                    }

                    // Projects
                    if (resume.Projects.Any())
                    {
                        col.Item().Column(s =>
                        {
                            s.Item().SectionHeader("PROJECTS");
                            foreach (var proj in resume.Projects)
                            {
                                s.Item().PaddingTop(6).Column(c =>
                                {
                                    c.Item().Text(proj.Name).Bold().FontSize(11);
                                    if (!string.IsNullOrEmpty(proj.Description))
                                        c.Item().PaddingTop(2).Text(proj.Description).FontSize(9.5f);
                                    if (!string.IsNullOrEmpty(proj.Url))
                                        c.Item().Text(proj.Url).FontSize(9).FontColor("#0066CC").Italic();
                                });
                            }
                        });
                        col.Item().PaddingTop(10);
                    }

                    // Certifications
                    if (certs.Any())
                    {
                        col.Item().Column(s =>
                        {
                            s.Item().SectionHeader("CERTIFICATIONS");
                            foreach (var cert in certs)
                                s.Item().PaddingTop(4).Text($"• {cert}").FontSize(9.5f);
                        });
                    }
                });
            });
        }).GeneratePdf();
    }

    // ── MODERN ───────────────────────────────────────────────────────────────
    private static byte[] GenerateModernPdf(Resume resume)
    {
        var certs = GetCertifications(resume);
        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(0);
                page.DefaultTextStyle(x => x.FontSize(10).FontColor(DarkText));

                page.Content().Row(row =>
                {
                    // Left sidebar
                    row.ConstantItem(185).Background(PrimaryColor).Padding(20).Column(col =>
                    {
                        col.Item().PaddingBottom(16).Column(h =>
                        {
                            h.Item().Text(resume.Title).Bold().FontSize(14).FontColor(Colors.White);
                            if (!string.IsNullOrEmpty(resume.Summary))
                                h.Item().PaddingTop(8).Text(resume.Summary).FontSize(8.5f).FontColor("#FFCCCC").Italic();
                        });

                        if (resume.Skills.Any())
                        {
                            col.Item().PaddingTop(12).Column(s =>
                            {
                                s.Item().Text("SKILLS").Bold().FontSize(9).FontColor("#FFAAAA");
                                s.Item().PaddingTop(2).LineHorizontal(0.5f).LineColor("#FFFFFF40");
                                foreach (var skill in resume.Skills)
                                {
                                    s.Item().PaddingTop(5).Column(sk =>
                                    {
                                        sk.Item().Text(skill.Name).FontSize(9).FontColor(Colors.White);
                                        if (skill.Level != null)
                                        {
                                            var dots = skill.Level switch { "Expert" => "●●●", "Intermediate" => "●●○", _ => "●○○" };
                                            sk.Item().PaddingTop(1).Text(dots).FontSize(7).FontColor("#FFFFFF80");
                                        }
                                    });
                                }
                            });
                        }

                        if (certs.Any())
                        {
                            col.Item().PaddingTop(16).Column(s =>
                            {
                                s.Item().Text("CERTIFICATIONS").Bold().FontSize(9).FontColor("#FFAAAA");
                                s.Item().PaddingTop(2).LineHorizontal(0.5f).LineColor("#FFFFFF40");
                                foreach (var cert in certs)
                                    s.Item().PaddingTop(5).Text($"• {cert}").FontSize(8.5f).FontColor(Colors.White);
                            });
                        }
                    });

                    // Main content
                    row.RelativeItem().Padding(24).Column(col =>
                    {
                        if (resume.Experiences.Any())
                        {
                            col.Item().Column(s =>
                            {
                                s.Item().ModernSectionHeader("EXPERIENCE");
                                foreach (var exp in resume.Experiences)
                                {
                                    s.Item().PaddingTop(8).Column(c =>
                                    {
                                        c.Item().Row(r =>
                                        {
                                            r.RelativeItem().Text(exp.JobTitle).Bold().FontSize(11);
                                            r.AutoItem().Text($"{exp.StartDate} – {(exp.IsCurrentRole ? "Present" : exp.EndDate)}")
                                                .FontSize(8.5f).FontColor(MediumGray);
                                        });
                                        c.Item().Text(exp.Company).FontColor(PrimaryColor).FontSize(9.5f);
                                        if (!string.IsNullOrEmpty(exp.Description))
                                            c.Item().PaddingTop(3).Text(exp.Description).FontSize(9.5f);
                                    });
                                }
                            });
                            col.Item().PaddingTop(14);
                        }

                        if (resume.Educations.Any())
                        {
                            col.Item().Column(s =>
                            {
                                s.Item().ModernSectionHeader("EDUCATION");
                                foreach (var edu in resume.Educations)
                                {
                                    s.Item().PaddingTop(8).Column(c =>
                                    {
                                        c.Item().Row(r =>
                                        {
                                            r.RelativeItem().Text(t =>
                                            {
                                                t.Span(edu.Degree).Bold().FontSize(11);
                                                if (!string.IsNullOrEmpty(edu.FieldOfStudy))
                                                    t.Span($" in {edu.FieldOfStudy}");
                                            });
                                            r.AutoItem().Text($"{edu.StartDate} – {(edu.Current ? "Present" : edu.EndDate)}")
                                                .FontSize(8.5f).FontColor(MediumGray);
                                        });
                                        c.Item().Text(edu.Institution).FontColor(PrimaryColor).FontSize(9.5f);
                                    });
                                }
                            });
                            col.Item().PaddingTop(14);
                        }

                        if (resume.Projects.Any())
                        {
                            col.Item().Column(s =>
                            {
                                s.Item().ModernSectionHeader("PROJECTS");
                                foreach (var proj in resume.Projects)
                                {
                                    s.Item().PaddingTop(8).Column(c =>
                                    {
                                        c.Item().Text(proj.Name).Bold().FontSize(11);
                                        if (!string.IsNullOrEmpty(proj.Description))
                                            c.Item().PaddingTop(2).Text(proj.Description).FontSize(9.5f);
                                        if (!string.IsNullOrEmpty(proj.Url))
                                            c.Item().Text(proj.Url).FontSize(8.5f).FontColor("#0066CC").Italic();
                                    });
                                }
                            });
                        }
                    });
                });
            });
        }).GeneratePdf();
    }

    // ── MINIMAL ──────────────────────────────────────────────────────────────
    private static byte[] GenerateMinimalPdf(Resume resume)
    {
        var certs = GetCertifications(resume);
        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.MarginHorizontal(2.2f, Unit.Centimetre);
                page.MarginVertical(2f, Unit.Centimetre);
                page.DefaultTextStyle(x => x.FontSize(10).FontColor(DarkText));

                page.Content().Column(col =>
                {
                    // Minimal header — just name + summary, no color
                    col.Item().PaddingBottom(16).Column(h =>
                    {
                        h.Item().Text(resume.Title).Bold().FontSize(24).FontColor(DarkText);
                        if (!string.IsNullOrEmpty(resume.Summary))
                            h.Item().PaddingTop(6).Text(resume.Summary).FontSize(10).FontColor(MediumGray);
                    });

                    col.Item().LineHorizontal(0.5f).LineColor(BorderColor);
                    col.Item().PaddingTop(14);

                    if (resume.Experiences.Any())
                    {
                        col.Item().Column(s =>
                        {
                            s.Item().Text("Experience").FontSize(11).Bold().FontColor(DarkText);
                            col.Item().PaddingTop(2).LineHorizontal(0.5f).LineColor(BorderColor);
                            foreach (var exp in resume.Experiences)
                            {
                                s.Item().PaddingTop(8).Row(r =>
                                {
                                    r.ConstantItem(110).Column(c =>
                                    {
                                        c.Item().Text($"{exp.StartDate}").FontSize(9).FontColor(MediumGray);
                                        c.Item().Text($"– {(exp.IsCurrentRole ? "Present" : exp.EndDate)}").FontSize(9).FontColor(MediumGray);
                                    });
                                    r.RelativeItem().Column(c =>
                                    {
                                        c.Item().Text(exp.JobTitle).Bold();
                                        c.Item().Text(exp.Company).FontColor(MediumGray).FontSize(9.5f);
                                        if (!string.IsNullOrEmpty(exp.Description))
                                            c.Item().PaddingTop(3).Text(exp.Description).FontSize(9.5f);
                                    });
                                });
                            }
                        });
                        col.Item().PaddingTop(14);
                    }

                    if (resume.Educations.Any())
                    {
                        col.Item().Column(s =>
                        {
                            s.Item().Text("Education").FontSize(11).Bold();
                            col.Item().PaddingTop(2).LineHorizontal(0.5f).LineColor(BorderColor);
                            foreach (var edu in resume.Educations)
                            {
                                s.Item().PaddingTop(8).Row(r =>
                                {
                                    r.ConstantItem(110).Column(c =>
                                    {
                                        c.Item().Text($"{edu.StartDate}").FontSize(9).FontColor(MediumGray);
                                        c.Item().Text($"– {(edu.Current ? "Present" : edu.EndDate)}").FontSize(9).FontColor(MediumGray);
                                    });
                                    r.RelativeItem().Column(c =>
                                    {
                                        c.Item().Text(t =>
                                        {
                                            t.Span(edu.Degree).Bold();
                                            if (!string.IsNullOrEmpty(edu.FieldOfStudy))
                                                t.Span($", {edu.FieldOfStudy}");
                                        });
                                        c.Item().Text(edu.Institution).FontColor(MediumGray).FontSize(9.5f);
                                    });
                                });
                            }
                        });
                        col.Item().PaddingTop(14);
                    }

                    if (resume.Skills.Any())
                    {
                        col.Item().Column(s =>
                        {
                            s.Item().Text("Skills").FontSize(11).Bold();
                            col.Item().PaddingTop(2).LineHorizontal(0.5f).LineColor(BorderColor);
                            s.Item().PaddingTop(8).Text(string.Join("  ·  ", resume.Skills.Select(sk => sk.Name))).FontSize(9.5f);
                        });
                        col.Item().PaddingTop(14);
                    }

                    if (resume.Projects.Any())
                    {
                        col.Item().Column(s =>
                        {
                            s.Item().Text("Projects").FontSize(11).Bold();
                            col.Item().PaddingTop(2).LineHorizontal(0.5f).LineColor(BorderColor);
                            foreach (var proj in resume.Projects)
                            {
                                s.Item().PaddingTop(8).Column(c =>
                                {
                                    c.Item().Text(proj.Name).Bold();
                                    if (!string.IsNullOrEmpty(proj.Description))
                                        c.Item().PaddingTop(2).Text(proj.Description).FontSize(9.5f);
                                    if (!string.IsNullOrEmpty(proj.Url))
                                        c.Item().Text(proj.Url).FontSize(8.5f).FontColor("#0066CC").Italic();
                                });
                            }
                        });
                        col.Item().PaddingTop(14);
                    }

                    if (certs.Any())
                    {
                        col.Item().Column(s =>
                        {
                            s.Item().Text("Certifications").FontSize(11).Bold();
                            col.Item().PaddingTop(2).LineHorizontal(0.5f).LineColor(BorderColor);
                            foreach (var cert in certs)
                                s.Item().PaddingTop(4).Text($"• {cert}").FontSize(9.5f);
                        });
                    }
                });
            });
        }).GeneratePdf();
    }

    // ── CREATIVE ─────────────────────────────────────────────────────────────
    private static byte[] GenerateCreativePdf(Resume resume)
    {
        var certs = GetCertifications(resume);
        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(0);
                page.DefaultTextStyle(x => x.FontSize(10).FontColor(DarkText));

                page.Content().Column(col =>
                {
                    // Full-width colored header
                    col.Item().Background(PrimaryColor).Padding(28).Column(h =>
                    {
                        h.Item().Text(resume.Title).Bold().FontSize(26).FontColor(Colors.White);
                        if (!string.IsNullOrEmpty(resume.Summary))
                            h.Item().PaddingTop(8).Text(resume.Summary).FontSize(10).FontColor("#FFCCCC");
                    });

                    col.Item().PaddingHorizontal(28).PaddingTop(20).Column(body =>
                    {
                        // Experience — full width
                        if (resume.Experiences.Any())
                        {
                            body.Item().Column(s =>
                            {
                                s.Item().CreativeSectionHeader("EXPERIENCE");
                                foreach (var exp in resume.Experiences)
                                {
                                    s.Item().PaddingTop(8).Column(c =>
                                    {
                                        c.Item().Text(t =>
                                        {
                                            t.Span(exp.JobTitle).Bold().FontSize(11);
                                            t.Span($"  @  {exp.Company}").FontColor(PrimaryColor);
                                        });
                                        c.Item().Text($"{exp.StartDate} – {(exp.IsCurrentRole ? "Present" : exp.EndDate)}")
                                            .FontSize(8.5f).FontColor(MediumGray);
                                        if (!string.IsNullOrEmpty(exp.Description))
                                            c.Item().PaddingTop(3).Text(exp.Description).FontSize(9.5f);
                                    });
                                }
                            });
                            body.Item().PaddingTop(16);
                        }

                        // Education — full width
                        if (resume.Educations.Any())
                        {
                            body.Item().Column(s =>
                            {
                                s.Item().CreativeSectionHeader("EDUCATION");
                                foreach (var edu in resume.Educations)
                                {
                                    s.Item().PaddingTop(8).Column(c =>
                                    {
                                        c.Item().Text(t =>
                                        {
                                            t.Span(edu.Degree).Bold();
                                            if (!string.IsNullOrEmpty(edu.FieldOfStudy))
                                                t.Span($" · {edu.FieldOfStudy}");
                                        });
                                        c.Item().Text(edu.Institution).FontColor(PrimaryColor).FontSize(9.5f);
                                        c.Item().Text($"{edu.StartDate} – {(edu.Current ? "Present" : edu.EndDate)}")
                                            .FontSize(8.5f).FontColor(MediumGray);
                                    });
                                }
                            });
                            body.Item().PaddingTop(16);
                        }

                        // Projects — full width
                        if (resume.Projects.Any())
                        {
                            body.Item().Column(s =>
                            {
                                s.Item().CreativeSectionHeader("PROJECTS");
                                foreach (var proj in resume.Projects)
                                {
                                    s.Item().PaddingTop(8).Column(c =>
                                    {
                                        c.Item().Text(proj.Name).Bold();
                                        if (!string.IsNullOrEmpty(proj.Description))
                                            c.Item().PaddingTop(2).Text(proj.Description).FontSize(9.5f);
                                        if (!string.IsNullOrEmpty(proj.Url))
                                            c.Item().Text(proj.Url).FontSize(8.5f).FontColor("#0066CC").Italic();
                                    });
                                }
                            });
                            body.Item().PaddingTop(16);
                        }

                        // Skills — inline text spans that wrap naturally
                        if (resume.Skills.Any())
                        {
                            body.Item().Column(s =>
                            {
                                s.Item().CreativeSectionHeader("SKILLS");
                                var skillList = resume.Skills.ToList();
                                s.Item().PaddingTop(8).Text(t =>
                                {
                                    for (int i = 0; i < skillList.Count; i++)
                                    {
                                        var skill = skillList[i];
                                        t.Span(skill.Name).FontSize(9.5f);
                                        if (skill.Level != null)
                                            t.Span($" ({skill.Level})").FontSize(8.5f).FontColor(MediumGray);
                                        if (i < skillList.Count - 1)
                                            t.Span("   ·   ").FontSize(9.5f).FontColor(MediumGray);
                                    }
                                });
                            });
                            body.Item().PaddingTop(16);
                        }

                        // Certifications
                        if (certs.Any())
                        {
                            body.Item().Column(s =>
                            {
                                s.Item().CreativeSectionHeader("CERTIFICATIONS");
                                foreach (var cert in certs)
                                    s.Item().PaddingTop(5).Text($"• {cert}").FontSize(9.5f);
                            });
                            body.Item().PaddingTop(16);
                        }
                    });
                });
            });
        }).GeneratePdf();
    }
}

// ── QuestPDF extension helpers ────────────────────────────────────────────────
internal static class PdfExtensions
{
    public static void SectionHeader(this IContainer container, string text)
    {
        container.BorderBottom(1.5f).BorderColor("#3D0C11").PaddingBottom(3)
            .Text(text).Bold().FontSize(10).FontColor("#3D0C11");
    }

    public static void ModernSectionHeader(this IContainer container, string text)
    {
        container.PaddingBottom(4)
            .Text(text).Bold().FontSize(9).FontColor("#3D0C11");
    }

    public static void CreativeSectionHeader(this IContainer container, string text)
    {
        container.Background("#F5F5F5").Padding(4).PaddingLeft(8)
            .Text(text).Bold().FontSize(9).FontColor("#3D0C11");
    }
}
