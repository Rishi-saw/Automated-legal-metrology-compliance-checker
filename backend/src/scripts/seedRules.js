import '../setup/env.js';
import { prisma } from '../setup/prisma.js';
import { 
  COMPLIANCE_RULES, 
  COMPLIANCE_CATEGORIES,
  RULE_PRIORITIES,
  RULE_CATEGORIES_INFO
} from '../config/complianceRules.js';

async function seedComplianceRules() {
  console.log('🌱 Seeding compliance rules and categories...');
  console.log('Rules found in config:', Object.keys(COMPLIANCE_RULES).length);
  console.log('Categories found in config:', Object.keys(RULE_CATEGORIES_INFO).length);

  try {
    // First, seed compliance categories
    console.log('📂 Creating compliance categories...');
    
    for (const [categoryCode, categoryInfo] of Object.entries(RULE_CATEGORIES_INFO)) {
      await prisma.complianceCategory.upsert({
        where: { code: categoryCode },
        update: {
          name: categoryInfo.name,
          description: categoryInfo.description,
          color: categoryInfo.color
        },
        create: {
          code: categoryCode,
          name: categoryInfo.name,
          description: categoryInfo.description,
          color: categoryInfo.color,
          sortOrder: getSortOrder(categoryCode)
        }
      });
      console.log(`✅ Category: ${categoryInfo.name}`);
    }

    // Then, seed compliance rules
    console.log('\n📋 Creating compliance rules...');
    
    for (const [ruleKey, rule] of Object.entries(COMPLIANCE_RULES)) {
      await prisma.complianceRule.upsert({
        where: { ruleCode: rule.id },
        update: {
          name: rule.name,
          description: rule.description,
          category: rule.category,
          priority: rule.priority,
          fieldName: rule.field,
          isRequired: rule.required,
          validationPattern: rule.validationPattern?.source || null,
          legalReference: rule.legalReference,
          errorMessage: rule.errorMessage,
          warningMessage: rule.warningMessage || null,
          isActive: true,
          version: '1.0'
        },
        create: {
          ruleCode: rule.id,
          name: rule.name,
          description: rule.description,
          category: rule.category,
          priority: rule.priority,
          fieldName: rule.field,
          isRequired: rule.required,
          validationPattern: rule.validationPattern?.source || null,
          legalReference: rule.legalReference,
          errorMessage: rule.errorMessage,
          warningMessage: rule.warningMessage || null,
          isActive: true,
          version: '1.0'
        }
      });
      console.log(`✅ Rule: ${rule.name} (${rule.id})`);
    }

    // Display summary
    const totalCategories = await prisma.complianceCategory.count();
    const totalRules = await prisma.complianceRule.count();
    const criticalRules = await prisma.complianceRule.count({
      where: { priority: RULE_PRIORITIES.CRITICAL }
    });

    console.log('\n📊 Seeding Summary:');
    console.log(`   📂 Categories: ${totalCategories}`);
    console.log(`   📋 Total Rules: ${totalRules}`);
    console.log(`   🚨 Critical Rules: ${criticalRules}`);
    console.log(`   ⚠️  High Priority Rules: ${await prisma.complianceRule.count({ where: { priority: RULE_PRIORITIES.HIGH } })}`);
    console.log(`   📝 Medium Priority Rules: ${await prisma.complianceRule.count({ where: { priority: RULE_PRIORITIES.MEDIUM } })}`);

    console.log('\n🎉 Compliance rules seeding completed successfully!');
    
  } catch (error) {
    console.error('❌ Error seeding compliance rules:', error);
    throw error;
  }
}

function getSortOrder(categoryCode) {
  const order = {
    [COMPLIANCE_CATEGORIES.MANDATORY_LABELING]: 1,
    [COMPLIANCE_CATEGORIES.PRICE_DECLARATION]: 2,
    [COMPLIANCE_CATEGORIES.QUANTITY_DECLARATION]: 3,
    [COMPLIANCE_CATEGORIES.ORIGIN_DECLARATION]: 4,
    [COMPLIANCE_CATEGORIES.MANUFACTURER_INFO]: 5,
    [COMPLIANCE_CATEGORIES.DATE_MARKING]: 6,
    [COMPLIANCE_CATEGORIES.QUALITY_STANDARDS]: 7
  };
  return order[categoryCode] || 99;
}

// Run seeding if this file is executed directly
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  seedComplianceRules()
    .then(() => {
      console.log('✨ Database seeded successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Seeding failed:', error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

export { seedComplianceRules };